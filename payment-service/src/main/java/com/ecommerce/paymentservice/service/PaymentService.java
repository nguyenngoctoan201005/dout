package com.ecommerce.paymentservice.service;

import jakarta.validation.constraints.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final Set<String> ALLOWED_METHODS = Set.of("COD", "VNPAY", "MOMO");

    private final JdbcTemplate jdbc;
    private final RestClient orderClient;
    private final RestClient notificationClient;
    private final byte[] webhookSecret;

    @Autowired
    public PaymentService(JdbcTemplate jdbc,
                          RestClient.Builder builder,
                          @Value("${duot.store.order.url:http://order-service:8084/order}") String orderUrl,
                          @Value("${duot.store.notification.url:http://notification-service:8091/notification}") String notificationUrl,
                          @Value("${duot.store.stock.key:}") String internalKey,
                          @Value("${duot.store.payment.webhook-secret:}") String webhookSecret) {
        this.jdbc = jdbc;
        this.orderClient = builder.clone().baseUrl(orderUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.notificationClient = builder.clone().baseUrl(notificationUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.webhookSecret = (webhookSecret == null ? "" : webhookSecret.trim()).getBytes(StandardCharsets.UTF_8);
    }

    public record Payment(long id, int orderId, String owner, String method, BigDecimal amount,
                          String status, String paymentRef, OffsetDateTime createdAt, OffsetDateTime updatedAt) {}

    public record CreatePaymentRequest(@NotNull @Positive Integer orderId,
                                       @NotBlank String owner,
                                       @NotBlank String method,
                                       @NotNull @PositiveOrZero BigDecimal amount) {}

    public record PaymentWebhook(@NotNull @Positive Integer orderId,
                                 @NotBlank String paymentRef,
                                 @NotBlank @Pattern(regexp = "PAID|FAILED") String result) {}

    public record OrderCallback(String paymentRef, boolean succeeded, String actor) {}

    private static final RowMapper<Payment> MAPPER = (rs, n) -> new Payment(
            rs.getLong("id"),
            rs.getInt("order_id"),
            rs.getString("owner"),
            rs.getString("method"),
            rs.getBigDecimal("amount"),
            rs.getString("status"),
            rs.getString("payment_ref"),
            rs.getObject("created_at", OffsetDateTime.class),
            rs.getObject("updated_at", OffsetDateTime.class)
    );

    public List<Payment> list(String owner) {
        return owner == null
                ? jdbc.query("select * from payment_transactions order by id desc limit 200", MAPPER)
                : jdbc.query("select * from payment_transactions where owner = ? order by id desc limit 200", MAPPER, owner);
    }

    public Payment findByOrderId(int orderId, String caller, boolean isAdmin) {
        List<Payment> rows = isAdmin
                ? jdbc.query("select * from payment_transactions where order_id = ?", MAPPER, orderId)
                : jdbc.query("select * from payment_transactions where order_id = ? and owner = ?", MAPPER, orderId, caller);
        return rows.stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
    }

    @Transactional
    public Payment createIntent(CreatePaymentRequest req) {
        String method = req.method().trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_METHODS.contains(method)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported payment method: " + method);
        }
        String initialStatus = "COD".equals(method) ? "UNPAID" : "PENDING";
        jdbc.update("""
                insert into payment_transactions (order_id, owner, method, amount, status)
                values (?, ?, ?, ?, ?)
                on conflict (order_id) do nothing
                """, req.orderId(), req.owner(), method, req.amount(), initialStatus);
        return findByOrderId(req.orderId(), null, true);
    }

    public Payment handleWebhook(PaymentWebhook webhook, String signatureHeader) {
        verifyWebhookSignature(webhook, signatureHeader);
        boolean succeeded = "PAID".equals(webhook.result());
        Payment updated = recordOutcome(webhook.orderId(), webhook.paymentRef(), succeeded);
        notifyOrderService(webhook.orderId(), webhook.paymentRef(), succeeded, "payment-gateway");
        notifyEmail(updated.owner(),
                "Payment " + (succeeded ? "confirmed" : "failed") + " for order #" + updated.orderId(),
                "Payment reference " + webhook.paymentRef() + " (" + updated.method() + ") status: " + updated.status());
        return updated;
    }

    public Payment sandboxPay(String owner, int orderId) {
        Payment existing = findByOrderId(orderId, owner, false);
        if ("PAID".equals(existing.status())) {
            return existing;
        }
        if (!"PENDING".equals(existing.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment is not pending");
        }
        String ref = existing.method() + "-DEMO-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        Payment updated = recordOutcome(orderId, ref, true);
        notifyOrderService(orderId, ref, true, owner);
        notifyEmail(owner,
                "Thanh toán thành công đơn hàng #" + orderId,
                "Đơn hàng #" + orderId + " đã thanh toán qua " + existing.method() + " (mã giao dịch: " + ref + ").");
        return updated;
    }

    @Transactional
    public Payment markCodPaid(int orderId) {
        jdbc.update("""
                update payment_transactions set status = 'PAID', payment_ref = coalesce(payment_ref, 'COD-COLLECTED'), updated_at = now()
                where order_id = ? and method = 'COD'
                """, orderId);
        return findByOrderId(orderId, null, true);
    }

    @Transactional
    public Payment markPaid(int orderId, String paymentRef) {
        jdbc.update("""
                update payment_transactions set status = 'PAID', payment_ref = ?, updated_at = now()
                where order_id = ?
                """, paymentRef, orderId);
        return findByOrderId(orderId, null, true);
    }

    @Transactional
    public void refundOrCancel(int orderId) {
        jdbc.update("""
                update payment_transactions
                set status = case when status = 'PAID' then 'REFUND_PENDING' else 'CANCELLED' end,
                    updated_at = now()
                where order_id = ?
                """, orderId);
    }

    @Transactional
    protected Payment recordOutcome(int orderId, String paymentRef, boolean succeeded) {
        List<Payment> rows = jdbc.query("select * from payment_transactions where order_id = ? for update", MAPPER, orderId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found for order " + orderId);
        }
        Payment current = rows.getFirst();
        if ("PAID".equals(current.status())) {
            return current;
        }
        String nextStatus = succeeded ? "PAID" : "FAILED";
        jdbc.update("""
                update payment_transactions set status = ?, payment_ref = ?, updated_at = now()
                where order_id = ?
                """, nextStatus, paymentRef, orderId);
        log.info("Payment updated orderId={} ref={} status={}", orderId, paymentRef, nextStatus);
        return findByOrderId(orderId, null, true);
    }

    private void notifyOrderService(int orderId, String paymentRef, boolean succeeded, String actor) {
        orderClient.post()
                .uri("/internal/orders/{id}/payment-callback", orderId)
                .body(new OrderCallback(paymentRef, succeeded, actor))
                .retrieve()
                .toBodilessEntity();
    }

    private void notifyEmail(String recipient, String subject, String body) {
        try {
            notificationClient.post()
                    .uri("/internal/notifications/send")
                    .body(Map.of("recipient", recipient, "subject", subject, "body", body, "eventType", "PAYMENT"))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort payment notification failed: {}", ex.getMessage());
        }
    }

    public String computeWebhookSignature(PaymentWebhook webhook) {
        String data = webhook.orderId() + ":" + webhook.paymentRef() + ":" + webhook.result();
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(webhookSecret, "HmacSHA256"));
            byte[] digest = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }

    private void verifyWebhookSignature(PaymentWebhook webhook, String signatureHeader) {
        if (webhookSecret.length == 0 || !StringUtils.hasText(signatureHeader)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Missing webhook signature");
        }
        String expected = computeWebhookSignature(webhook);
        if (!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                signatureHeader.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid webhook signature");
        }
    }
}
