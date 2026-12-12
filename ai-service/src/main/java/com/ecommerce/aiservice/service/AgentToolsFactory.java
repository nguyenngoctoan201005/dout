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
import java.util.Locale;

@Component
public class AgentToolsFactory {
    private static final Logger log = LoggerFactory.getLogger(AgentToolsFactory.class);

    private final RestClient orderClient;
    private final RestClient promotionClient;
    private final ObjectMapper objectMapper;

    public AgentToolsFactory(RestClient.Builder builder, AiProperties props, ObjectMapper objectMapper) {
        this.orderClient = builder.clone().baseUrl(props.orderUrl()).build();
        this.promotionClient = builder.clone().baseUrl(props.promotionUrl()).build();
        this.objectMapper = objectMapper;
    }

    public UserScopedTools forUser(String authorizationHeader) {
        return new UserScopedTools(orderClient, promotionClient, objectMapper, authorizationHeader);
    }

    public static class UserScopedTools {
        private final RestClient orderClient;
        private final RestClient promotionClient;
        private final ObjectMapper objectMapper;
        private final String authorizationHeader;

        UserScopedTools(RestClient orderClient, RestClient promotionClient, ObjectMapper objectMapper, String authorizationHeader) {
            this.orderClient = orderClient;
            this.promotionClient = promotionClient;
            this.objectMapper = objectMapper;
            this.authorizationHeader = authorizationHeader;
        }

        @Tool(description = "Tra cứu danh sách đơn hàng gần nhất và trạng thái đơn hàng của khách hàng đang đăng nhập (mã đơn, trạng thái, tổng tiền, mã vận đơn, phương thức thanh toán).")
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
                StringBuilder sb = new StringBuilder("Danh sách đơn hàng gần đây của khách hàng:\n");
                for (JsonNode ord : content) {
                    int id = ord.path("orderId").asInt();
                    String status = ord.path("status").asText("UNKNOWN");
                    BigDecimal fee = ord.path("orderFee").decimalValue();
                    String payMethod = ord.path("paymentMethod").asText("COD");
                    String payStatus = ord.path("paymentStatus").asText("");
                    String tracking = ord.path("trackingNumber").asText("");
                    String date = ord.path("orderDate").asText("");
                    sb.append("- Đơn #").append(id)
                            .append(" | Trạng thái: ").append(status)
                            .append(" | Tổng tiền: ").append(vnd.format(fee)).append(" VND")
                            .append(" | Thanh toán: ").append(payMethod);
                    if (StringUtils.hasText(payStatus)) sb.append(" (").append(payStatus).append(")");
                    if (StringUtils.hasText(tracking)) sb.append(" | Mã vận đơn: ").append(tracking);
                    if (StringUtils.hasText(date)) sb.append(" | Ngày đặt: ").append(date);
                    JsonNode items = ord.path("items");
                    if (items.isArray() && !items.isEmpty()) {
                        sb.append(" | Sản phẩm: ");
                        for (int i = 0; i < items.size(); i++) {
                            if (i > 0) sb.append(", ");
                            sb.append(items.get(i).path("productTitle").asText())
                                    .append(" x").append(items.get(i).path("quantity").asInt(1));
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

        @Tool(description = "Kiểm tra mã giảm giá / voucher (ví dụ DUOT10, FREESHIP) và tính chính xác số tiền được giảm cho một tổng giá trị đơn hàng (đơn vị VND).")
        public String validateVoucherCode(
                @ToolParam(description = "Mã voucher cần kiểm tra, ví dụ DUOT10 hoặc FREESHIP") String code,
                @ToolParam(description = "Tổng giá trị đơn hàng tính bằng VND, ví dụ 20000000") long subtotalVnd) {
            if (!StringUtils.hasText(code)) {
                return "Thiếu mã voucher cần kiểm tra.";
            }
            try {
                String raw = promotionClient.get()
                        .uri("/api/vouchers/validate?code={code}&subtotal={subtotal}",
                                code.trim().toUpperCase(Locale.ROOT), Math.max(0, subtotalVnd))
                        .retrieve()
                        .body(String.class);
                if (!StringUtils.hasText(raw)) {
                    return "Không tìm thấy thông tin mã " + code;
                }
                JsonNode node = objectMapper.readTree(raw);
                boolean valid = node.path("valid").asBoolean(false);
                long discount = node.path("discountAmount").asLong(0L);
                String message = node.path("message").asText("");
                NumberFormat vnd = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
                if (valid) {
                    return String.format("Mã %s HỢP LỆ cho đơn %s VND: được giảm %s VND. (%s)",
                            code.trim().toUpperCase(Locale.ROOT), vnd.format(subtotalVnd), vnd.format(discount), message);
                }
                return String.format("Mã %s KHÔNG HỢP LỆ cho đơn %s VND: %s",
                        code.trim().toUpperCase(Locale.ROOT), vnd.format(subtotalVnd), message);
            } catch (Exception ex) {
                log.warn("Voucher validation tool failed: {}", ex.getMessage());
                return "Không thể kiểm tra mã giảm giá lúc này.";
            }
        }
    }
}
