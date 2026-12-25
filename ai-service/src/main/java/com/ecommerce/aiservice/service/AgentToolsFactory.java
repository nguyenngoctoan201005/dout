package com.ecommerce.aiservice.service;

import com.ecommerce.aiservice.config.AiProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component
public class AgentToolsFactory {
    private static final Logger log = LoggerFactory.getLogger(AgentToolsFactory.class);
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter VN_DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final RestClient orderClient;
    private final RestClient promotionClient;
    private final RestClient warrantyClient;
    private final ObjectMapper objectMapper;

    public AgentToolsFactory(RestClient.Builder builder, AiProperties props, ObjectMapper objectMapper) {
        this.orderClient = builder.clone().baseUrl(props.orderUrl()).build();
        this.promotionClient = builder.clone().baseUrl(props.promotionUrl()).build();
        this.warrantyClient = builder.clone().baseUrl(props.warrantyUrl()).build();
        this.objectMapper = objectMapper;
    }

    public UserScopedTools forUser(String authorizationHeader) {
        return new UserScopedTools(orderClient, promotionClient, warrantyClient, objectMapper, authorizationHeader);
    }

    static String formatOrderStatusVi(String status) {
        if (!StringUtils.hasText(status)) return "Đang cập nhật";
        return switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "PENDING_PAYMENT" -> "Chờ thanh toán trực tuyến";
            case "PLACED" -> "Đã đặt hàng (chờ cửa hàng xác nhận)";
            case "CONFIRMED" -> "Đã xác nhận (đang chuẩn bị hàng)";
            case "SHIPPING" -> "Đang giao hàng";
            case "COMPLETED" -> "Đã hoàn tất giao hàng";
            case "CANCELLING" -> "Đang xử lý hủy đơn";
            case "CANCELLED" -> "Đã hủy";
            case "DECLINED" -> "Bị từ chối";
            case "FAILED" -> "Đặt hàng không thành công";
            default -> status;
        };
    }

    static String formatPaymentStatusVi(String status) {
        if (!StringUtils.hasText(status)) return "";
        return switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "UNPAID" -> "Chưa thanh toán";
            case "PENDING" -> "Đang chờ thanh toán";
            case "PAID" -> "Đã thanh toán";
            case "FAILED" -> "Thanh toán thất bại";
            case "REFUND_PENDING" -> "Đang chờ hoàn tiền";
            case "CANCELLED" -> "Đã hủy thanh toán";
            default -> status;
        };
    }

    static String formatWarrantyStatusVi(String status) {
        if (!StringUtils.hasText(status)) return "Đang cập nhật";
        return switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "SUBMITTED" -> "Đã gửi yêu cầu (chờ bộ phận bảo hành tiếp nhận)";
            case "RECEIVED" -> "Đã tiếp nhận (đang kiểm tra & xử lý)";
            case "RESOLVED" -> "Đã xử lý xong";
            case "REJECTED" -> "Từ chối bảo hành";
            default -> status;
        };
    }

    static String formatDateVi(String raw) {
        if (!StringUtils.hasText(raw)) return "";
        String trimmed = raw.trim();
        try {
            return OffsetDateTime.parse(trimmed).atZoneSameInstant(VN_ZONE).format(VN_DATE_TIME);
        } catch (Exception ignored) {
            // try Instant / LocalDateTime
        }
        try {
            return Instant.parse(trimmed).atZone(VN_ZONE).format(VN_DATE_TIME);
        } catch (Exception ignored) {
            // try LocalDateTime
        }
        try {
            return LocalDateTime.parse(trimmed).format(VN_DATE_TIME);
        } catch (Exception ignored) {
            return trimmed;
        }
    }

    public static class UserScopedTools {
        private final RestClient orderClient;
        private final RestClient promotionClient;
        private final RestClient warrantyClient;
        private final ObjectMapper objectMapper;
        private final String authorizationHeader;

        UserScopedTools(
                RestClient orderClient,
                RestClient promotionClient,
                RestClient warrantyClient,
                ObjectMapper objectMapper,
                String authorizationHeader) {
            this.orderClient = orderClient;
            this.promotionClient = promotionClient;
            this.warrantyClient = warrantyClient;
            this.objectMapper = objectMapper;
            this.authorizationHeader = authorizationHeader;
        }

        @Tool(description = "Tra cứu danh sách đơn hàng gần nhất và trạng thái đơn hàng của khách hàng đang đăng nhập (mã đơn, trạng thái tiếng Việt, sản phẩm, tổng tiền, ngày đặt, mã vận đơn, phương thức thanh toán).")
        public String getMyRecentOrders() {
            if (!StringUtils.hasText(authorizationHeader)) {
                return "Khách hàng chưa đăng nhập. Hãy lịch sự nhắc khách đăng nhập tài khoản DuoT Store để tra cứu đơn hàng cá nhân.";
            }
            try {
                String raw = orderClient.get()
                        .uri("/api/orders?page=0&size=5")
                        .header("Authorization", authorizationHeader)
                        .retrieve()
                        .body(String.class);
                if (!StringUtils.hasText(raw)) {
                    return "Khách hàng chưa có đơn hàng nào tại DuoT Store.";
                }
                JsonNode root = objectMapper.readTree(raw);
                JsonNode content = root.has("content") ? root.get("content") : root;
                if (content == null || !content.isArray() || content.isEmpty()) {
                    return "Khách hàng hiện chưa có đơn hàng nào tại DuoT Store.";
                }
                NumberFormat vnd = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
                StringBuilder sb = new StringBuilder("Danh sách đơn hàng gần đây của khách hàng (mới nhất đứng đầu):\n");
                for (JsonNode ord : content) {
                    int id = ord.path("orderId").asInt();
                    String statusVi = formatOrderStatusVi(ord.path("status").asText(""));
                    BigDecimal fee = ord.path("orderFee").decimalValue();
                    String payMethod = ord.path("paymentMethod").asText("COD");
                    String payStatusVi = formatPaymentStatusVi(ord.path("paymentStatus").asText(""));
                    String tracking = ord.path("trackingNumber").asText("");
                    String dateVi = formatDateVi(ord.path("orderDate").asText(""));
                    sb.append("- Đơn #").append(id)
                            .append(" | Trạng thái: ").append(statusVi)
                            .append(" | Tổng tiền: ").append(vnd.format(fee)).append("đ")
                            .append(" | Thanh toán: ").append(payMethod);
                    if (StringUtils.hasText(payStatusVi)) sb.append(" (").append(payStatusVi).append(")");
                    if (StringUtils.hasText(tracking)) sb.append(" | Mã vận đơn: ").append(tracking);
                    if (StringUtils.hasText(dateVi)) sb.append(" | Ngày đặt: ").append(dateVi);
                    JsonNode items = ord.path("items");
                    if (items.isArray() && !items.isEmpty()) {
                        sb.append(" | Sản phẩm: ");
                        for (int i = 0; i < items.size(); i++) {
                            if (i > 0) sb.append(", ");
                            sb.append(items.get(i).path("productTitle").asText())
                                    .append(" ×").append(items.get(i).path("quantity").asInt(1));
                        }
                    }
                    sb.append('\n');
                }
                return sb.toString();
            } catch (Exception ex) {
                log.warn("Order lookup tool failed: {}", ex.getMessage());
                return "Không thể tra cứu đơn hàng lúc này (phiên đăng nhập có thể đã hết hạn). Hãy hướng dẫn khách kiểm tra trong mục Đơn hàng của tôi.";
            }
        }

        @Tool(description = "Tra cứu danh sách phiếu yêu cầu bảo hành cá nhân và tiến độ xử lý bảo hành của khách hàng đang đăng nhập.")
        public String getMyWarrantyClaims() {
            if (!StringUtils.hasText(authorizationHeader)) {
                return "Khách hàng chưa đăng nhập. Hãy lịch sự nhắc khách đăng nhập tài khoản DuoT Store để tra cứu tiến độ phiếu bảo hành cá nhân.";
            }
            try {
                String raw = warrantyClient.get()
                        .uri("/api/warranties")
                        .header("Authorization", authorizationHeader)
                        .retrieve()
                        .body(String.class);
                if (!StringUtils.hasText(raw)) {
                    return "Khách hàng hiện chưa có phiếu yêu cầu bảo hành nào tại DuoT Store.";
                }
                JsonNode root = objectMapper.readTree(raw);
                JsonNode list = root.has("content") ? root.get("content") : root;
                if (list == null || !list.isArray() || list.isEmpty()) {
                    return "Khách hàng hiện chưa có phiếu yêu cầu bảo hành nào tại DuoT Store.";
                }
                StringBuilder sb = new StringBuilder("Danh sách phiếu bảo hành của khách hàng (mới nhất đứng đầu):\n");
                int count = 0;
                for (JsonNode claim : list) {
                    if (count++ >= 5) break;
                    int id = claim.path("id").asInt();
                    int orderId = claim.path("orderId").asInt();
                    String title = claim.path("productTitle").asText("Laptop");
                    String statusVi = formatWarrantyStatusVi(claim.path("status").asText(""));
                    String issue = claim.path("issue").asText("");
                    String note = claim.path("note").asText("");
                    String serial = claim.path("serialNumber").asText("");
                    String createdVi = formatDateVi(claim.path("createdAt").asText(""));
                    sb.append("- Phiếu bảo hành #").append(id)
                            .append(" (Đơn #").append(orderId).append(")")
                            .append(" | Sản phẩm: ").append(title)
                            .append(" | Trạng thái: ").append(statusVi);
                    if (StringUtils.hasText(serial)) sb.append(" | Số serial: ").append(serial);
                    if (StringUtils.hasText(issue)) sb.append(" | Mô tả lỗi: ").append(issue);
                    if (StringUtils.hasText(note)) sb.append(" | Ghi chú kỹ thuật: ").append(note);
                    if (StringUtils.hasText(createdVi)) sb.append(" | Ngày gửi: ").append(createdVi);
                    sb.append('\n');
                }
                return sb.toString();
            } catch (Exception ex) {
                log.warn("Warranty lookup tool failed: {}", ex.getMessage());
                return "Không thể tra cứu phiếu bảo hành lúc này. Hãy hướng dẫn khách kiểm tra trực tiếp trong mục Đơn hàng của tôi -> Bảo hành.";
            }
        }

        @Tool(description = "Kiểm tra mã giảm giá / voucher bất kỳ (ví dụ DUOT10, FREESHIP hoặc mã khuyến mãi khác) và tính chính xác số tiền được giảm cho một tổng giá trị đơn hàng (đơn vị VND).")
        public String validateVoucherCode(
                @ToolParam(description = "Mã voucher cần kiểm tra, ví dụ DUOT10 hoặc FREESHIP") String code,
                @ToolParam(description = "Tổng giá trị đơn hàng tính bằng VND, ví dụ 20000000") long subtotalVnd) {
            if (!StringUtils.hasText(code)) {
                return "Thiếu mã voucher cần kiểm tra.";
            }
            String normalizedCode = code.trim().toUpperCase(Locale.ROOT);
            try {
                String raw = promotionClient.get()
                        .uri("/api/vouchers/validate?code={code}&subtotal={subtotal}",
                                normalizedCode, Math.max(0, subtotalVnd))
                        .retrieve()
                        .body(String.class);
                if (!StringUtils.hasText(raw)) {
                    return "Không tìm thấy thông tin mã " + normalizedCode;
                }
                JsonNode node = objectMapper.readTree(raw);
                boolean valid = node.path("valid").asBoolean(false);
                long discount = node.path("discountAmount").asLong(0L);
                String message = node.path("message").asText("");
                NumberFormat vnd = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
                if (valid) {
                    return String.format("Mã %s HỢP LỆ cho đơn %sđ: được giảm %sđ. (%s)",
                            normalizedCode, vnd.format(subtotalVnd), vnd.format(discount), message);
                }
                return String.format("Mã %s KHÔNG HỢP LỆ cho đơn %sđ: %s",
                        normalizedCode, vnd.format(subtotalVnd), message);
            } catch (Exception ex) {
                log.warn("Voucher validation tool failed: {}", ex.getMessage());
                return "Không thể kiểm tra mã giảm giá lúc này.";
            }
        }
    }
}
