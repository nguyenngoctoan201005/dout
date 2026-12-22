package com.ecommerce.warrantyservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class WarrantyService {
    private static final Logger log = LoggerFactory.getLogger(WarrantyService.class);
    private static final int MAX_LIST_LIMIT = 200;
    private static final int DEFAULT_WARRANTY_MONTHS = 12;

    private static final RowMapper<Claim> CLAIM = (rs, row) -> new Claim(
            rs.getInt("id"),
            rs.getInt("order_id"),
            rs.getInt("product_id"),
            rs.getString("product_title"),
            rs.getString("issue"),
            rs.getString("status"),
            rs.getString("note"),
            rs.getString("customer_name"),
            rs.getString("phone"),
            rs.getObject("created_at", OffsetDateTime.class),
            rs.getString("serial_number"));

    public record Claim(int id, int orderId, int productId, String productTitle, String issue, String status,
                        String note, String customerName, String phone, OffsetDateTime createdAt,
                        String serialNumber) {}

    public record ClaimsPage(List<Claim> content, long totalElements, int totalPages) {}

    public record VerifiedOrderItem(String productTitle, OffsetDateTime completedAt,
                                    String customerName, String phone) {}

    private static final String NOTIFICATION_TOPIC = "notification.events";

    private final JdbcTemplate jdbc;
    private final RestClient orderClient;
    private final RestClient notificationClient;
    private final ObjectMapper objectMapper;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final boolean kafkaEnabled;

    public WarrantyService(JdbcTemplate jdbc,
                           RestClient.Builder builder,
                           String orderUrl,
                           String notificationUrl,
                           String internalKey) {
        this(jdbc, builder, new ObjectMapper(), null, false, orderUrl, notificationUrl, internalKey);
    }

    @Autowired
    public WarrantyService(JdbcTemplate jdbc,
                           RestClient.Builder builder,
                           ObjectMapper objectMapper,
                           @Autowired(required = false) KafkaTemplate<String, String> kafkaTemplate,
                           @Value("${duot.store.kafka.enabled:false}") boolean kafkaEnabled,
                           @Value("${duot.store.order.url:http://order-service:8084/order}") String orderUrl,
                           @Value("${duot.store.notification.url:http://notification-service:8091/notification}") String notificationUrl,
                           @Value("${duot.store.stock.key:}") String internalKey) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.kafkaTemplate = kafkaTemplate;
        this.kafkaEnabled = kafkaEnabled;
        this.orderClient = builder.clone().baseUrl(orderUrl).defaultHeader("X-Internal-Key", internalKey).build();
        this.notificationClient = builder.clone().baseUrl(notificationUrl).defaultHeader("X-Internal-Key", internalKey).build();
    }

    public List<Claim> list(String owner) {
        return owner == null
                ? jdbc.query("select * from laptop_warranties order by id desc limit ?", CLAIM, MAX_LIST_LIMIT)
                : jdbc.query("select * from laptop_warranties where owner = ? order by id desc limit ?", CLAIM, owner, MAX_LIST_LIMIT);
    }

    public ClaimsPage adminPage(int page, int size) {
        int limit = Math.clamp(size, 1, 100);
        Long totalObj = jdbc.queryForObject("select count(*) from laptop_warranties", Long.class);
        long total = totalObj == null ? 0L : totalObj;
        var rows = jdbc.query("select * from laptop_warranties order by id desc limit ? offset ?", CLAIM,
                limit, (long) Math.max(0, page) * limit);
        return new ClaimsPage(rows, total, (int) Math.ceilDiv(total, limit));
    }

    public List<Claim> forOrders(String owner, List<Integer> orderIds) {
        if (orderIds.isEmpty() || orderIds.size() > 20 || orderIds.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select between 1 and 20 valid orders");
        }
        return jdbc.query("select * from laptop_warranties where owner = ? and order_id = any (?) order by id desc", statement -> {
            statement.setString(1, owner);
            statement.setArray(2, statement.getConnection().createArrayOf("integer", orderIds.toArray()));
        }, CLAIM);
    }

    public Claim create(String owner, int orderId, int productId, String issue, String serialNumber) {
        VerifiedOrderItem matched = verifyOrderItem(owner, orderId, productId);
        if (matched.completedAt() != null
                && matched.completedAt().plusMonths(DEFAULT_WARRANTY_MONTHS).isBefore(OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Warranty period has expired");
        }
        var ids = jdbc.query("""
                insert into laptop_warranties
                  (owner, order_id, product_id, product_title, customer_name, phone, issue, serial_number)
                values (?, ?, ?, ?, ?, ?, ?, ?)
                on conflict (order_id, product_id) do nothing returning id
                """, (rs, n) -> rs.getInt(1),
                owner, orderId, productId, matched.productTitle(), matched.customerName(), matched.phone(), issue, serialNumber);
        if (ids.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Warranty request already exists");
        }
        Claim created = find(ids.getFirst());
        notifyEmail(owner,
                "Đã tiếp nhận yêu cầu bảo hành #" + created.id(),
                "Yêu cầu bảo hành cho sản phẩm " + created.productTitle() + " (Đơn #" + orderId + ") đã được gửi thành công.");
        return created;
    }

    public Claim update(int id, String status, String note) {
        Claim claim = find(id);
        if (claim.status().equals(status)) {
            if (!Objects.equals(claim.note(), note)) {
                jdbc.update("update laptop_warranties set note = ?, updated_at = now() where id = ? and status = ?",
                        note, id, claim.status());
                return find(id);
            }
            return claim;
        }
        boolean allowed = switch (claim.status()) {
            case "SUBMITTED" -> "RECEIVED".equals(status);
            case "RECEIVED" -> "RESOLVED".equals(status) || "REJECTED".equals(status);
            default -> false;
        };
        if (!allowed || jdbc.update(
                "update laptop_warranties set status = ?, note = ?, updated_at = now() where id = ? and status = ?",
                status, note, id, claim.status()) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Invalid warranty status transition");
        }
        Claim updated = find(id);
        String owner = jdbc.queryForObject("select owner from laptop_warranties where id = ?", String.class, id);
        if (owner != null) {
            notifyEmail(owner,
                    "Cập nhật bảo hành #" + id + ": " + status,
                    "Yêu cầu bảo hành cho " + updated.productTitle() + " đã chuyển sang trạng thái " + status
                            + (note != null && !note.isBlank() ? ". Ghi chú: " + note : ""));
        }
        return updated;
    }

    private VerifiedOrderItem verifyOrderItem(String owner, int orderId, int productId) {
        try {
            VerifiedOrderItem item = orderClient.get()
                    .uri("/internal/orders/{orderId}/verify-item?owner={owner}&productId={productId}", orderId, owner, productId)
                    .retrieve()
                    .body(VerifiedOrderItem.class);
            if (item == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Completed order item not found");
            }
            return item;
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Completed order item not found");
        }
    }

    private void notifyEmail(String recipient, String subject, String body) {
        if (kafkaEnabled && kafkaTemplate != null) {
            try {
                String payload = objectMapper.writeValueAsString(Map.of(
                        "eventId", UUID.randomUUID().toString(),
                        "recipient", recipient,
                        "subject", subject,
                        "body", body,
                        "eventType", "WARRANTY"
                ));
                kafkaTemplate.send(NOTIFICATION_TOPIC, recipient, payload);
                return;
            } catch (Exception ex) {
                log.warn("Kafka warranty notification publish failed, falling back to REST: {}", ex.getMessage());
            }
        }
        try {
            notificationClient.post()
                    .uri("/internal/notifications/send")
                    .body(Map.of("recipient", recipient, "subject", subject, "body", body, "eventType", "WARRANTY"))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort warranty notification failed: {}", ex.getMessage());
        }
    }

    private Claim find(int id) {
        return jdbc.query("select * from laptop_warranties where id = ?", CLAIM, id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
