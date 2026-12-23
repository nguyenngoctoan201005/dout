package com.ecommerce.orderservice.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryRegistry;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Supplier;

@Service
public class CheckoutService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CheckoutService.class);
    private static final BigDecimal DEFAULT_SHIPPING_FEE = BigDecimal.valueOf(30_000);
    private static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(15_000_000);
    private static final int MAX_RECOVERY_RETRIES = 20;
    private static final Set<String> ALLOWED_PAYMENT_METHODS = Set.of("COD", "VNPAY", "MOMO");
    private static final String NOTIFICATION_TOPIC = "notification.events";

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final ObjectMapper json;
    private final RestClient stockClient;
    private final RestClient promotionClient;
    private final RestClient paymentClient;
    private final RestClient notificationClient;
    private final CircuitBreaker stockCircuitBreaker;
    private final Retry stockRetry;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final boolean kafkaEnabled;

    public CheckoutService(JdbcTemplate jdbc, TransactionTemplate transactions, ObjectMapper json,
                           RestClient.Builder builder,
                           CircuitBreakerRegistry circuitBreakerRegistry,
                           RetryRegistry retryRegistry,
                           String inventoryUrl,
                           String promotionUrl,
                           String paymentUrl,
                           String notificationUrl,
                           String internalKey) {
        this(jdbc, transactions, json, builder, circuitBreakerRegistry, retryRegistry,
                null, false, inventoryUrl, promotionUrl, paymentUrl, notificationUrl, internalKey);
    }

    @Autowired
    public CheckoutService(JdbcTemplate jdbc, TransactionTemplate transactions, ObjectMapper json,
                           RestClient.Builder builder,
                           CircuitBreakerRegistry circuitBreakerRegistry,
                           RetryRegistry retryRegistry,
                           @Autowired(required = false) KafkaTemplate<String, String> kafkaTemplate,
                           @Value("${duot.store.kafka.enabled:false}") boolean kafkaEnabled,
                           @Value("${duot.store.inventory.url:http://inventory-service:8085/inventory}") String inventoryUrl,
                           @Value("${duot.store.promotion.url:http://promotion-service:8087/promotion}") String promotionUrl,
                           @Value("${duot.store.payment.url:http://payment-service:8089/payment}") String paymentUrl,
                           @Value("${duot.store.notification.url:http://notification-service:8091/notification}") String notificationUrl,
                           @Value("${duot.store.stock.key:}") String internalKey) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.json = json;
        this.kafkaTemplate = kafkaTemplate;
        this.kafkaEnabled = kafkaEnabled;
        this.stockClient = builder.clone().baseUrl(inventoryUrl).defaultHeader("X-Stock-Key", internalKey).build();
        this.promotionClient = builder.clone().baseUrl(promotionUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.paymentClient = builder.clone().baseUrl(paymentUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.notificationClient = builder.clone().baseUrl(notificationUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.stockCircuitBreaker = circuitBreakerRegistry.circuitBreaker("stockService");
        this.stockRetry = retryRegistry.retry("stockService");
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Item(@NotNull @Positive Integer productId, @NotNull @Positive Integer quantity,
                       @Size(max = 64) String color) {
        public Item(Integer productId, Integer quantity) {
            this(productId, quantity, null);
        }
    }

    public record Request(@NotBlank @Size(max = 100) String fullName,
                          @NotBlank @Size(max = 30) String phone,
                          @NotBlank @Size(max = 400) String address,
                          @Size(max = 400) String note,
                          @NotEmpty @Size(max = 50) List<@NotNull @Valid Item> items,
                          @Size(max = 24) String paymentMethod,
                          @Size(max = 40) String voucherCode) {
        public Request(String fullName, String phone, String address, String note, List<Item> items) {
            this(fullName, phone, address, note, items, "COD", null);
        }

        public String resolvedPaymentMethod() {
            return StringUtils.hasText(paymentMethod) ? paymentMethod.trim().toUpperCase(Locale.ROOT) : "COD";
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Line(int productId, int quantity, String productTitle, BigDecimal unitPrice, String color) {
        public Line(int productId, int quantity, String productTitle, BigDecimal unitPrice) {
            this(productId, quantity, productTitle, unitPrice, null);
        }
    }

    public record Order(int orderId, OffsetDateTime orderDate, String orderDesc, BigDecimal orderFee,
                        String status, String fullName, String phone, String address, List<Line> items,
                        String paymentMethod, String paymentStatus, String voucherCode,
                        BigDecimal discountAmount, BigDecimal shippingFee, String trackingNumber) {
        public Order(int orderId, OffsetDateTime orderDate, String orderDesc, BigDecimal orderFee,
                     String status, String fullName, String phone, String address, List<Line> items) {
            this(orderId, orderDate, orderDesc, orderFee, status, fullName, phone, address, items,
                    "COD", "UNPAID", null, BigDecimal.ZERO, DEFAULT_SHIPPING_FEE, null);
        }
    }

    public record StatusHistoryEntry(String status, String actor, String note, OffsetDateTime createdAt) {}
    public record OrderDetail(Order order, List<StatusHistoryEntry> history) {}
    public record StatusChange(@NotBlank String status, @Size(max = 100) String trackingNumber) {
        public StatusChange(String status) {
            this(status, null);
        }
    }
    public record OrderPage(List<Order> content, long totalElements, int totalPages) {}
    public record OrderStats(long totalOrders, long placedOrders, long confirmedOrders,
                             long completedOrders, long cancelledOrders, BigDecimal totalRevenue) {}
    public record VerifiedOrderItem(String productTitle, OffsetDateTime completedAt,
                                    String customerName, String phone) {}
    private record Pending(int id, String owner, UUID reservation, String status, String request,
                           String paymentMethod, String voucherCode) {}
    private record VoucherRedeemResponse(String code, BigDecimal discountAmount) {}

    private sealed interface ReserveOutcome {
        record Reserved(List<Line> lines) implements ReserveOutcome {}
        record OutOfStock() implements ReserveOutcome {}
    }

    public Order place(String owner, UUID requestId, Request request) {
        if (request.items().stream().map(Item::productId).distinct().count() != request.items().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate products");
        }
        String paymentMethod = request.resolvedPaymentMethod();
        if (!ALLOWED_PAYMENT_METHODS.contains(paymentMethod)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported payment method: " + paymentMethod);
        }
        String normalizedVoucher = StringUtils.hasText(request.voucherCode())
                ? request.voucherCode().trim().toUpperCase(Locale.ROOT) : null;

        String payload = serialize(request);
        jdbc.update("""
                insert into laptop_orders (owner, request_id, reservation_id, request_payload, full_name, phone, address, note, payment_method, voucher_code, recovery_after)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now() + interval '30 seconds') on conflict (owner, request_id) do nothing
                """, owner, requestId, UUID.randomUUID(), payload, request.fullName(), request.phone(),
                request.address(), request.note(), paymentMethod, normalizedVoucher);

        int id = jdbc.queryForObject("""
                select id from laptop_orders where owner = ? and request_id = ?
                """, Integer.class, owner, requestId);
        Order order = finishPending(id, payload);
        if ("DECLINED".equals(order.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Insufficient stock");
        }
        return order;
    }

    private Order finishPending(int id, String expectedRequest) {
        Pending pending = transactions.execute(tx -> {
            Pending locked = lockOrder(id);
            if (expectedRequest != null && !Objects.equals(locked.request(), expectedRequest)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Order request already exists");
            }
            return locked;
        });
        if (pending == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }

        return switch (pending.status()) {
            case "RESERVING" -> completeReservation(pending);
            case "CANCELLING" -> completeCancellation(pending);
            default -> find(id);
        };
    }

    private Order completeReservation(Pending pending) {
        ReserveOutcome outcome;
        Map<Integer, String> selectedColors = new HashMap<>();
        try {
            Request request = json.readValue(pending.request(), Request.class);
            for (Item item : request.items()) {
                if (item.productId() != null && StringUtils.hasText(item.color())) {
                    selectedColors.put(item.productId(), item.color().trim());
                }
            }
            outcome = reserve(pending.reservation(), request.items());
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Could not restore the checkout request", error);
        }

        if (outcome instanceof ReserveOutcome.OutOfStock) {
            return transactions.execute(tx -> {
                Pending current = lockOrder(pending.id());
                if ("RESERVING".equals(current.status())) {
                    jdbc.update("update laptop_orders set status = 'DECLINED', updated_at = now() where id = ?",
                            pending.id());
                    recordHistory(pending.id(), "DECLINED", "system", "Insufficient stock");
                    log.info("Order declined orderId={} reservationId={}", pending.id(), pending.reservation());
                }
                return find(pending.id());
            });
        }

        List<Line> reservedLines = ((ReserveOutcome.Reserved) outcome).lines();
        List<Line> lines = reservedLines.stream()
                .map(line -> {
                    String color = selectedColors.getOrDefault(line.productId(), line.color());
                    return new Line(line.productId(), line.quantity(), line.productTitle(), line.unitPrice(), color);
                })
                .toList();
        BigDecimal subtotal = lines.stream()
                .map(line -> line.unitPrice().multiply(BigDecimal.valueOf(line.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal shippingFee = subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0 ? BigDecimal.ZERO : DEFAULT_SHIPPING_FEE;
        String serializedLines = serialize(lines);
        boolean onlinePayment = !"COD".equalsIgnoreCase(pending.paymentMethod());

        BigDecimal discount = BigDecimal.ZERO;
        if (StringUtils.hasText(pending.voucherCode())) {
            try {
                discount = redeemVoucher(pending.voucherCode(), subtotal, pending.id());
            } catch (ResponseStatusException ex) {
                release(pending.reservation());
                transactions.executeWithoutResult(tx -> {
                    jdbc.update("update laptop_orders set status = 'DECLINED', updated_at = now() where id = ?", pending.id());
                    recordHistory(pending.id(), "DECLINED", "system", "Voucher rejected: " + ex.getReason());
                });
                throw ex;
            }
        }

        final BigDecimal finalDiscount = discount;
        final BigDecimal total = subtotal.subtract(finalDiscount).max(BigDecimal.ZERO).add(shippingFee);
        final String targetStatus = onlinePayment ? "PENDING_PAYMENT" : "PLACED";
        final String paymentStatus = onlinePayment ? "PENDING" : "UNPAID";

        record TransitionedOrder(Order order, boolean transitioned) {}
        TransitionedOrder result = transactions.execute(tx -> {
            Pending current = lockOrder(pending.id());
            boolean transitioned = false;
            if ("RESERVING".equals(current.status())) {
                jdbc.update("""
                        update laptop_orders
                        set status = ?, payment_status = ?,
                            payment_expires_at = case when ? then now() + interval '15 minutes' else null end,
                            shipping_fee = ?, discount_amount = ?, total = ?, lines = ?,
                            retry_count = 0, updated_at = now()
                        where id = ?
                        """, targetStatus, paymentStatus, onlinePayment, shippingFee, finalDiscount, total, serializedLines, pending.id());
                recordHistory(pending.id(), targetStatus, "customer",
                        onlinePayment ? "Awaiting " + current.paymentMethod() + " payment" : "COD order placed");
                log.info("Order placed orderId={} reservationId={} status={}", pending.id(), pending.reservation(), targetStatus);
                transitioned = true;
            }
            return new TransitionedOrder(find(pending.id()), transitioned);
        });

        if (result != null && result.transitioned()) {
            createPaymentIntent(pending.id(), pending.owner(), pending.paymentMethod(), total);
            String itemsSummary = lines.stream()
                    .map(l -> l.productTitle()
                            + (StringUtils.hasText(l.color()) ? " (Màu: " + l.color() + ")" : "")
                            + " ×" + l.quantity())
                    .collect(java.util.stream.Collectors.joining(", "));
            notifyCustomer(pending.owner(),
                    "Xác nhận đơn hàng #" + pending.id(),
                    "Đơn hàng #" + pending.id() + " (" + pending.paymentMethod() + ") gồm: " + itemsSummary
                            + ". Tổng tiền: " + total.toPlainString()
                            + " VND, trạng thái: " + targetStatus + ".",
                    "ORDER_PLACED");
        }
        return result == null ? find(pending.id()) : result.order();
    }

    private Order completeCancellation(Pending pending) {
        release(pending.reservation());
        if (StringUtils.hasText(pending.voucherCode())) {
            releaseVoucher(pending.voucherCode(), pending.id());
        }
        refundPayment(pending.id());

        record TransitionedOrder(Order order, boolean transitioned) {}
        TransitionedOrder result = transactions.execute(tx -> {
            Pending current = lockOrder(pending.id());
            boolean transitioned = false;
            if ("CANCELLING".equals(current.status())) {
                jdbc.update("""
                        update laptop_orders
                        set status = 'CANCELLED',
                            payment_status = case when payment_status = 'PAID' then 'REFUND_PENDING' else 'CANCELLED' end,
                            retry_count = 0, updated_at = now()
                        where id = ?
                        """, pending.id());
                recordHistory(pending.id(), "CANCELLED", "system", "Stock released");
                log.info("Order cancelled orderId={} reservationId={}", pending.id(), pending.reservation());
                transitioned = true;
            }
            return new TransitionedOrder(find(pending.id()), transitioned);
        });

        if (result != null && result.transitioned()) {
            notifyCustomer(pending.owner(),
                    "Đơn hàng #" + pending.id() + " đã được hủy",
                    "Đơn hàng #" + pending.id() + " đã được hủy và hoàn trả tồn kho thành công.",
                    "ORDER_CANCELLED");
        }
        return result == null ? find(pending.id()) : result.order();
    }

    /** Sandbox payment confirmation for the authenticated owner in local/demo mode. */
    public Order confirmSandboxPayment(String owner, int orderId) {
        Order existing = findForOwnerOrAdmin(orderId, owner, false);
        if (!"PENDING_PAYMENT".equals(existing.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is not awaiting payment");
        }
        String ref = existing.paymentMethod() + "-DEMO-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        Order updated = applyPaymentOutcome(orderId, ref, true, owner);
        markPaymentPaid(orderId, ref);
        notifyCustomer(owner,
                "Thanh toán thành công đơn hàng #" + orderId,
                "Đơn hàng #" + orderId + " đã thanh toán qua " + existing.paymentMethod() + " (mã: " + ref + ").",
                "PAYMENT_PAID");
        return updated;
    }

    public Order applyPaymentOutcome(int orderId, String paymentRef, boolean succeeded, String actor) {
        Order updated = transactions.execute(tx -> {
            Pending current = lockOrder(orderId);
            if ("PLACED".equals(current.status()) || "CONFIRMED".equals(current.status()) || "COMPLETED".equals(current.status())) {
                return find(orderId);
            }
            if (!"PENDING_PAYMENT".equals(current.status())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Order cannot accept payment in status " + current.status());
            }
            if (succeeded) {
                jdbc.update("""
                        update laptop_orders
                        set status = 'PLACED', payment_status = 'PAID', payment_ref = ?, updated_at = now()
                        where id = ?
                        """, paymentRef, orderId);
                recordHistory(orderId, "PLACED", actor, "Payment confirmed (" + paymentRef + ")");
            } else {
                jdbc.update("""
                        update laptop_orders
                        set status = 'CANCELLING', payment_status = 'FAILED', payment_ref = ?, recovery_after = now() + interval '30 seconds', updated_at = now()
                        where id = ?
                        """, paymentRef, orderId);
                recordHistory(orderId, "CANCELLING", actor, "Payment failed (" + paymentRef + ")");
            }
            return find(orderId);
        });

        if (updated != null && "CANCELLING".equals(updated.status())) {
            return finishPending(orderId, null);
        }
        return updated;
    }

    public VerifiedOrderItem verifyOrderItem(String owner, int orderId, int productId) {
        var items = jdbc.query("""
                select line ->> 'productTitle', o.completed_at, o.full_name, o.phone
                from laptop_orders o cross join lateral jsonb_array_elements(o.lines::jsonb) line
                where o.id = ? and o.owner = ? and o.status = 'COMPLETED'
                  and (line ->> 'productId')::integer = ?
                """, (rs, n) -> new VerifiedOrderItem(
                rs.getString(1),
                rs.getObject(2, OffsetDateTime.class),
                rs.getString(3),
                rs.getString(4)), orderId, owner, productId);
        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Completed order item not found");
        }
        return items.getFirst();
    }

    /** Customer self-cancellation while order is still PLACED or PENDING_PAYMENT. */
    public Order cancelByCustomer(String owner, int orderId) {
        Order order = transactions.execute(tx -> {
            Order existing = findForOwnerOrAdmin(orderId, owner, false);
            Pending current = lockOrder(existing.orderId());
            if ("CANCELLED".equals(current.status()) || "CANCELLING".equals(current.status())) {
                return find(orderId);
            }
            if (!"PLACED".equals(current.status()) && !"PENDING_PAYMENT".equals(current.status())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Only PLACED or PENDING_PAYMENT orders can be cancelled by customer");
            }
            jdbc.update("update laptop_orders set status = 'CANCELLING', recovery_after = now() + interval '30 seconds', updated_at = now() where id = ?", orderId);
            recordHistory(orderId, "CANCELLING", owner, "Cancelled by customer");
            return find(orderId);
        });

        if (order != null && "CANCELLING".equals(order.status())) {
            try {
                return finishPending(orderId, null);
            } catch (ResponseStatusException error) {
                if (error.getStatusCode() != HttpStatus.SERVICE_UNAVAILABLE) throw error;
                return find(orderId);
            }
        }
        return order;
    }

    public OrderDetail getDetail(int orderId, String caller, boolean isAdmin) {
        Order order = findForOwnerOrAdmin(orderId, caller, isAdmin);
        List<StatusHistoryEntry> history = jdbc.query("""
                select status, actor, note, created_at
                from order_status_history
                where order_id = ?
                order by created_at asc, id asc
                """, (rs, n) -> new StatusHistoryEntry(
                rs.getString("status"),
                rs.getString("actor"),
                rs.getString("note"),
                rs.getObject("created_at", OffsetDateTime.class)), orderId);
        return new OrderDetail(order, history);
    }

    @Scheduled(fixedDelayString = "${duot.store.order.recovery-delay-ms:5000}")
    public void recoverPendingOrders() {
        transactions.executeWithoutResult(tx -> {
            List<Integer> expired = jdbc.queryForList("""
                    update laptop_orders
                    set status = 'CANCELLING', payment_status = 'EXPIRED', recovery_after = now(), updated_at = now()
                    where id in (
                        select id from laptop_orders
                        where status = 'PENDING_PAYMENT' and payment_expires_at is not null and payment_expires_at <= now()
                        limit 10
                        for update skip locked
                    )
                    returning id
                    """, Integer.class);
            for (int id : expired) {
                recordHistory(id, "CANCELLING", "system", "Payment window expired");
            }
        });

        List<Integer> claimedIds = transactions.execute(tx -> jdbc.queryForList("""
                update laptop_orders
                set recovery_after = now() + interval '30 seconds', updated_at = now()
                where id in (
                    select id from laptop_orders
                    where status in ('RESERVING', 'CANCELLING') and recovery_after <= now()
                    order by recovery_after, id
                    limit 10
                    for update skip locked
                )
                returning id
                """, Integer.class));

        if (claimedIds == null || claimedIds.isEmpty()) {
            return;
        }

        for (int id : claimedIds) {
            try {
                finishPending(id, null);
            } catch (RuntimeException error) {
                deferRecovery(id, error);
            }
        }
    }

    private void deferRecovery(int id, RuntimeException error) {
        transactions.executeWithoutResult(tx -> {
            List<Integer> counts = jdbc.query(
                    "select retry_count from laptop_orders where id = ? and status in ('RESERVING', 'CANCELLING') for update",
                    (rs, n) -> rs.getInt(1), id);
            if (counts.isEmpty()) {
                return;
            }
            int nextRetry = counts.getFirst() + 1;
            if (nextRetry >= MAX_RECOVERY_RETRIES) {
                jdbc.update("""
                        update laptop_orders
                        set status = 'FAILED', retry_count = ?, updated_at = now()
                        where id = ? and status in ('RESERVING', 'CANCELLING')
                        """, nextRetry, id);
                recordHistory(id, "FAILED", "system", "Recovery retries exhausted");
                log.error("Order recovery exhausted retries orderId={} retries={} reason={}",
                        id, nextRetry, error.getClass().getSimpleName());
            } else {
                long backoffSeconds = Math.min(300L, 30L * (1L << Math.min(nextRetry - 1, 4)));
                jdbc.update("""
                        update laptop_orders
                        set retry_count = ?,
                            recovery_after = now() + (? * interval '1 second'),
                            updated_at = now()
                        where id = ? and status in ('RESERVING', 'CANCELLING')
                        """, nextRetry, backoffSeconds, id);
                log.warn("Order recovery deferred orderId={} retry={} nextInSec={} reason={}",
                        id, nextRetry, backoffSeconds, error.getClass().getSimpleName());
            }
        });
    }

    public OrderPage list(String owner, int page, int size) {
        return list(owner, page, size, null);
    }

    public OrderPage list(String owner, int page, int size, String search) {
        int pageSize = Math.clamp(size, 1, 100);
        long offset = (long) Math.max(0, page) * pageSize;

        StringBuilder where = new StringBuilder(" where status <> 'RESERVING'");
        List<Object> params = new ArrayList<>();
        if (owner != null) {
            where.append(" and owner = ?");
            params.add(owner);
        }
        if (StringUtils.hasText(search)) {
            String escaped = search.trim().toLowerCase(Locale.ROOT)
                    .replace("\\", "\\\\")
                    .replace("%", "\\%")
                    .replace("_", "\\_");
            String pattern = "%" + escaped + "%";
            where.append(
                    " and (lower(full_name) like ? escape '\\' or lower(phone) like ? escape '\\' or lower(status) like ? escape '\\' or cast(id as text) like ? escape '\\')");
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
        }

        Long count = jdbc.queryForObject("select count(*) from laptop_orders" + where, Long.class, params.toArray());
        long total = count == null ? 0L : count;

        List<Object> pageParams = new ArrayList<>(params);
        pageParams.add(pageSize);
        pageParams.add(offset);
        List<Order> rows = jdbc.query(
                "select * from laptop_orders" + where + " order by id desc limit ? offset ?",
                mapper(), pageParams.toArray());
        return new OrderPage(rows, total, (int) Math.ceilDiv(total, pageSize));
    }

    public OrderStats stats() {
        return jdbc.queryForObject("""
                select
                    count(*) filter (where status <> 'RESERVING') as total_orders,
                    count(*) filter (where status in ('PLACED', 'PENDING_PAYMENT')) as placed_orders,
                    count(*) filter (where status in ('CONFIRMED', 'SHIPPING')) as confirmed_orders,
                    count(*) filter (where status = 'COMPLETED') as completed_orders,
                    count(*) filter (where status in ('CANCELLED', 'CANCELLING')) as cancelled_orders,
                    coalesce(sum(total) filter (where status in ('PLACED', 'CONFIRMED', 'SHIPPING', 'COMPLETED')), 0) as total_revenue
                from laptop_orders
                """, (rs, n) -> new OrderStats(
                rs.getLong("total_orders"),
                rs.getLong("placed_orders"),
                rs.getLong("confirmed_orders"),
                rs.getLong("completed_orders"),
                rs.getLong("cancelled_orders"),
                rs.getBigDecimal("total_revenue")
        ));
    }

    public Order updateStatus(int id, String status) {
        return updateStatus(id, status, null, "admin");
    }

    public Order updateStatus(int id, String status, String trackingNumber, String actor) {
        record UpdateResult(Order order, String owner, String previousStatus) {}
        UpdateResult res = transactions.execute(transaction -> {
            Pending pending = lockOrder(id);
            if (pending.status().equals(status)
                    || ("CANCELLING".equals(pending.status()) && "CANCELLED".equals(status))) {
                return new UpdateResult(find(id), pending.owner(), pending.status());
            }
            boolean allowed = switch (pending.status()) {
                case "PENDING_PAYMENT" -> "CANCELLED".equals(status);
                case "PLACED" -> "CONFIRMED".equals(status) || "CANCELLED".equals(status);
                case "CONFIRMED" -> "SHIPPING".equals(status) || "COMPLETED".equals(status) || "CANCELLED".equals(status);
                case "SHIPPING" -> "COMPLETED".equals(status);
                default -> false;
            };
            if (!allowed) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Invalid status change");
            }
            String next = "CANCELLED".equals(status) ? "CANCELLING" : status;
            if ("COMPLETED".equals(next)) {
                jdbc.update("""
                        update laptop_orders
                        set status = ?,
                            payment_status = case when payment_method = 'COD' then 'PAID' else payment_status end,
                            tracking_number = coalesce(?, tracking_number),
                            completed_at = now(), updated_at = now(), recovery_after = now()
                        where id = ?
                        """, next, trackingNumber, id);
            } else {
                jdbc.update("""
                        update laptop_orders
                        set status = ?,
                            tracking_number = coalesce(?, tracking_number),
                            updated_at = now(), recovery_after = now() + interval '30 seconds'
                        where id = ?
                        """, next, trackingNumber, id);
            }
            recordHistory(id, next, actor == null ? "admin" : actor,
                    StringUtils.hasText(trackingNumber) ? "Tracking: " + trackingNumber : null);
            return new UpdateResult(find(id), pending.owner(), pending.status());
        });

        Order order = res.order();
        if (order != null && "CANCELLING".equals(order.status())) {
            try {
                return finishPending(id, null);
            } catch (ResponseStatusException error) {
                if (error.getStatusCode() != HttpStatus.SERVICE_UNAVAILABLE) throw error;
                return find(id);
            }
        }
        if (order != null && !order.status().equals(res.previousStatus())) {
            if ("COMPLETED".equals(order.status()) && "COD".equalsIgnoreCase(order.paymentMethod())) {
                markCodPaid(id);
            }
            notifyCustomer(res.owner(),
                    "Đơn hàng #" + id + " chuyển trạng thái: " + order.status(),
                    "Đơn hàng #" + id + " đã cập nhật sang trạng thái " + order.status()
                            + (StringUtils.hasText(order.trackingNumber()) ? " (Mã vận đơn: " + order.trackingNumber() + ")" : "") + ".",
                    "ORDER_STATUS");
        }
        return order;
    }

    private BigDecimal redeemVoucher(String code, BigDecimal subtotal, int orderId) {
        try {
            VoucherRedeemResponse response = promotionClient.post()
                    .uri("/internal/vouchers/redeem")
                    .body(Map.of("code", code, "subtotal", subtotal, "orderId", orderId))
                    .retrieve()
                    .body(VoucherRedeemResponse.class);
            return response == null || response.discountAmount() == null ? BigDecimal.ZERO : response.discountAmount();
        } catch (HttpClientErrorException ex) {
            throw new ResponseStatusException(ex.getStatusCode(), "Voucher could not be applied", ex);
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Promotion service unavailable", ex);
        }
    }

    private void releaseVoucher(String code, int orderId) {
        try {
            promotionClient.post()
                    .uri("/internal/vouchers/release/{code}?orderId={orderId}", code, orderId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort voucher release failed code={} orderId={} reason={}", code, orderId, ex.getMessage());
        }
    }

    private void createPaymentIntent(int orderId, String owner, String method, BigDecimal amount) {
        try {
            paymentClient.post()
                    .uri("/internal/payments")
                    .body(Map.of("orderId", orderId, "owner", owner, "method", method, "amount", amount))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort payment intent creation failed orderId={} reason={}", orderId, ex.getMessage());
        }
    }

    private void markCodPaid(int orderId) {
        try {
            paymentClient.post().uri("/internal/payments/{id}/mark-cod-paid", orderId).retrieve().toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort COD paid sync failed orderId={} reason={}", orderId, ex.getMessage());
        }
    }

    private void markPaymentPaid(int orderId, String ref) {
        try {
            paymentClient.post().uri("/internal/payments/{id}/mark-paid?ref={ref}", orderId, ref).retrieve().toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort payment paid sync failed orderId={} reason={}", orderId, ex.getMessage());
        }
    }

    private void refundPayment(int orderId) {
        try {
            paymentClient.post().uri("/internal/payments/{id}/refund", orderId).retrieve().toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort payment refund failed orderId={} reason={}", orderId, ex.getMessage());
        }
    }

    private void notifyCustomer(String recipient, String subject, String body, String eventType) {
        if (!StringUtils.hasText(recipient)) return;
        if (kafkaEnabled && kafkaTemplate != null) {
            try {
                String payload = json.writeValueAsString(Map.of(
                        "eventId", UUID.randomUUID().toString(),
                        "recipient", recipient,
                        "subject", subject,
                        "body", body,
                        "eventType", eventType
                ));
                kafkaTemplate.send(NOTIFICATION_TOPIC, recipient, payload);
                return;
            } catch (Exception ex) {
                log.warn("Kafka notification publish failed, falling back to REST recipient={} reason={}", recipient, ex.getMessage());
            }
        }
        try {
            notificationClient.post()
                    .uri("/internal/notifications/send")
                    .body(Map.of("recipient", recipient, "subject", subject, "body", body, "eventType", eventType))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort notification failed recipient={} reason={}", recipient, ex.getMessage());
        }
    }

    private Order findForOwnerOrAdmin(int orderId, String caller, boolean isAdmin) {
        List<Order> rows = isAdmin
                ? jdbc.query("select * from laptop_orders where id = ?", mapper(), orderId)
                : jdbc.query("select * from laptop_orders where id = ? and owner = ?", mapper(), orderId, caller);
        return rows.stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Pending lockOrder(int id) {
        return jdbc.query("""
                        select id, owner, reservation_id, status, request_payload, payment_method, voucher_code
                        from laptop_orders where id = ? for update
                        """,
                        (rs, n) -> new Pending(
                                rs.getInt(1),
                                rs.getString(2),
                                rs.getObject(3, UUID.class),
                                rs.getString(4),
                                rs.getString(5),
                                rs.getString(6),
                                rs.getString(7)), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private void recordHistory(int orderId, String status, String actor, String note) {
        jdbc.update("""
                insert into order_status_history (order_id, status, actor, note)
                values (?, ?, ?, ?)
                """, orderId, status, actor, note);
    }

    private ReserveOutcome reserve(UUID id, List<Item> items) {
        Supplier<ReserveOutcome> call = () -> {
            try {
                Line[] lines = stockClient.put().uri("/internal/stock/{id}", id)
                        .body(new StockRequest(items)).retrieve().body(Line[].class);
                return new ReserveOutcome.Reserved(List.of(Objects.requireNonNull(lines)));
            } catch (RestClientResponseException error) {
                if (error.getStatusCode() == HttpStatus.CONFLICT) {
                    return new ReserveOutcome.OutOfStock();
                }
                throw error;
            }
        };
        Supplier<ReserveOutcome> decorated = Retry.decorateSupplier(stockRetry,
                CircuitBreaker.decorateSupplier(stockCircuitBreaker, call));
        try {
            return decorated.get();
        } catch (CallNotPermittedException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Inventory service circuit open", error);
        } catch (RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Inventory service unavailable", error);
        }
    }

    private void release(UUID id) {
        Runnable call = () -> stockClient.delete().uri("/internal/stock/{id}", id).retrieve().toBodilessEntity();
        Runnable decorated = Retry.decorateRunnable(stockRetry,
                CircuitBreaker.decorateRunnable(stockCircuitBreaker, call));
        try {
            decorated.run();
        } catch (CallNotPermittedException | RestClientException error) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Inventory service unavailable", error);
        }
    }

    private record StockRequest(List<Item> items) {}

    private Order find(int id) {
        return jdbc.queryForObject("select * from laptop_orders where id = ?", mapper(), id);
    }

    private RowMapper<Order> mapper() {
        return (rs, n) -> new Order(
                rs.getInt("id"),
                rs.getObject("created_at", OffsetDateTime.class),
                rs.getString("note"),
                rs.getBigDecimal("total"),
                rs.getString("status"),
                rs.getString("full_name"),
                rs.getString("phone"),
                rs.getString("address"),
                deserializeLines(rs.getString("lines")),
                rs.getString("payment_method"),
                rs.getString("payment_status"),
                rs.getString("voucher_code"),
                rs.getBigDecimal("discount_amount"),
                rs.getBigDecimal("shipping_fee"),
                rs.getString("tracking_number")
        );
    }

    private List<Line> deserializeLines(String value) {
        try {
            return json.readValue(value, new TypeReference<List<Line>>() {});
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Could not read order lines", error);
        }
    }

    private String serialize(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalArgumentException("Could not write order data", error);
        }
    }
}
