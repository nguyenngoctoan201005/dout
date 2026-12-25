package com.ecommerce.aiservice.service;

import com.ecommerce.aiservice.config.AiProperties;
import com.ecommerce.aiservice.dto.AiDtos.CatalogPage;
import com.ecommerce.aiservice.dto.AiDtos.CatalogProduct;
import com.ecommerce.aiservice.dto.AiDtos.PolicyDoc;
import com.ecommerce.aiservice.dto.AiDtos.ProductReviewItem;
import com.ecommerce.aiservice.dto.AiDtos.ReviewPage;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
public class CatalogKnowledgeClient {
    private static final Logger log = LoggerFactory.getLogger(CatalogKnowledgeClient.class);

    private final RestClient productClient;
    private final RestClient promotionClient;
    private final ObjectMapper objectMapper;

    public CatalogKnowledgeClient(RestClient.Builder builder, AiProperties props) {
        this(builder, props, new ObjectMapper());
    }

    @Autowired
    public CatalogKnowledgeClient(RestClient.Builder builder, AiProperties props, ObjectMapper objectMapper) {
        this.productClient = builder.clone().baseUrl(props.productUrl()).build();
        this.promotionClient = StringUtils.hasText(props.promotionUrl())
                ? builder.clone().baseUrl(props.promotionUrl()).build()
                : null;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    public List<CatalogProduct> fetchAllProducts() {
        List<CatalogProduct> all = new java.util.ArrayList<>();
        int pageNum = 0;
        int pageSize = 50;
        try {
            while (pageNum < 20) {
                CatalogPage page = productClient.get()
                        .uri("/api/products/paging?page={page}&size={size}", pageNum, pageSize)
                        .retrieve()
                        .body(CatalogPage.class);
                if (page == null || page.content() == null || page.content().isEmpty()) {
                    break;
                }
                all.addAll(page.content());
                if (Boolean.TRUE.equals(page.last()) || page.content().size() < pageSize) {
                    break;
                }
                pageNum++;
            }
            return all;
        } catch (Exception ex) {
            log.warn("Could not fetch products from product-service: {}", ex.getMessage());
            return all;
        }
    }

    public CatalogProduct fetchProductById(int productId) {
        try {
            return productClient.get()
                    .uri("/api/products/{id}", productId)
                    .retrieve()
                    .body(CatalogProduct.class);
        } catch (Exception ex) {
            log.warn("Could not fetch product {}: {}", productId, ex.getMessage());
            return null;
        }
    }

    public List<ProductReviewItem> fetchRecentReviews(int productId) {
        try {
            ReviewPage page = productClient.get()
                    .uri("/api/products/{id}/reviews?page=0&size=5", productId)
                    .retrieve()
                    .body(ReviewPage.class);
            if (page == null || page.content() == null) {
                return List.of();
            }
            return page.content();
        } catch (Exception ex) {
            log.debug("Could not fetch reviews for product {}: {}", productId, ex.getMessage());
            return List.of();
        }
    }

    public List<PolicyDoc> storePolicies() {
        String voucherSummary = buildLiveVoucherSummary();
        return List.of(
                new PolicyDoc(
                        "shipping-and-vouchers",
                        "Chính sách vận chuyển, Freeship & Mã giảm giá DuoT Store",
                        "Chính sách vận chuyển và khuyến mãi tại DuoT Store:\n"
                                + "- Miễn phí vận chuyển (Freeship) toàn quốc cho mọi đơn hàng từ 15.000.000đ trở lên.\n"
                                + "- Đơn hàng dưới 15.000.000đ có phí vận chuyển tiêu chuẩn 30.000đ.\n"
                                + voucherSummary
                                + "- Tất cả laptop đều là hàng chính hãng 100%, nguyên seal, giá đã bao gồm VAT và xuất hóa đơn đầy đủ.\n"
                ),
                new PolicyDoc(
                        "warranty-and-returns",
                        "Chính sách bảo hành 12 tháng theo Serial & Đổi trả 30 ngày",
                        """
                        Chính sách bảo hành và đổi trả tại DuoT Store:
                        - Tất cả laptop được bảo hành chính hãng 12 tháng (hoặc theo thời hạn ghi trên trang chi tiết sản phẩm).
                        - Khách hàng có thể gửi yêu cầu bảo hành trực tuyến ngay trong mục "Đơn hàng của tôi" sau khi đơn hàng ở trạng thái Hoàn tất (COMPLETED), kèm số serial máy và mô tả lỗi.
                        - Tiến độ xử lý bảo hành được cập nhật minh bạch theo các trạng thái: Đã gửi (SUBMITTED) -> Đã tiếp nhận (RECEIVED) -> Đã xử lý (RESOLVED).
                        - Hỗ trợ đổi trả miễn phí trong vòng 30 ngày nếu phát sinh lỗi phần cứng từ nhà sản xuất.
                        - Hotline hỗ trợ mua hàng (8:00 - 21:30) và bảo hành (8:00 - 21:00): 1800 2097.
                        """
                ),
                new PolicyDoc(
                        "payment-methods",
                        "Phương thức thanh toán COD, VNPay và MoMo",
                        """
                        Phương thức thanh toán tại DuoT Store:
                        - COD (Thanh toán khi nhận hàng): Kiểm tra máy và thanh toán tiền mặt khi giao hàng.
                        - VNPay QR / ATM và Ví điện tử MoMo: Thanh toán trực tuyến nhanh chóng. Khi tạo đơn thanh toán online, hệ thống giữ tồn kho laptop trong 15 phút để đảm bảo không hết hàng trong lúc thanh toán.
                        - Mọi thay đổi trạng thái đơn hàng, thanh toán và bảo hành đều được gửi email thông báo tự động cho khách hàng.
                        """
                ),
                new PolicyDoc(
                        "buying-guide",
                        "Hướng dẫn chọn mua laptop theo nhu cầu sử dụng",
                        """
                        Kinh nghiệm chọn laptop tại DuoT Store:
                        - Học tập & Sinh viên (ngân sách dưới 15 triệu): Ưu tiên máy mỏng nhẹ, pin lâu, màn hình Full HD chống chói, RAM từ 8GB-16GB và SSD NVMe 512GB.
                        - Văn phòng, Doanh nhân & Lập trình (15 - 25 triệu): Nên chọn RAM 16GB trở lên để chạy đa nhiệm, IDE, Docker mượt mà; bàn phím gõ êm (như Lenovo ThinkPad, Dell, HP, ASUS Zenbook/Vivobook).
                        - Gaming, Thiết kế đồ họa & Kỹ thuật (từ 20 triệu trở lên): Ưu tiên laptop có card đồ họa rời (Dedicated GPU / NVIDIA GeForce RTX), hệ thống tản nhiệt tốt và màn hình tần số quét cao 144Hz.
                        - Khách hàng có thể tích chọn tối đa 3 laptop trên trang Danh mục để so sánh trực tiếp thông số kỹ thuật.
                        """
                )
        );
    }

    private String buildLiveVoucherSummary() {
        String defaultSummary = """
                - Mã giảm giá DUOT10: Giảm 10% giá trị đơn hàng (tối đa 1.000.000đ), áp dụng trực tiếp tại bước thanh toán.
                - Mã giảm giá FREESHIP: Giảm ngay phí vận chuyển cho đơn hàng.
                """;
        if (promotionClient == null) {
            return defaultSummary;
        }
        List<String> activeLines = new ArrayList<>();
        long probeSubtotal = 20_000_000L;
        NumberFormat vnd = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));

        Boolean duot10Valid = probeVoucher("DUOT10", probeSubtotal, vnd, activeLines,
                "- Mã giảm giá DUOT10 (đang hoạt động): Giảm 10% giá trị đơn hàng (tối đa 1.000.000đ), ví dụ đơn 20.000.000đ giảm %sđ.\n");
        Boolean freeshipValid = probeVoucher("FREESHIP", 10_000_000L, vnd, activeLines,
                "- Mã giảm giá FREESHIP (đang hoạt động): Hỗ trợ giảm phí vận chuyển (%sđ), áp dụng tại bước thanh toán.\n");

        if (duot10Valid == null && freeshipValid == null) {
            return defaultSummary;
        }
        if (activeLines.isEmpty()) {
            return "- Hiện các mã giảm giá mặc định đang tạm ngưng hoặc đã hết lượt sử dụng; khách hàng có thể kiểm tra mã khuyến mãi trực tiếp tại bước thanh toán.\n";
        }
        return String.join("", activeLines);
    }

    private Boolean probeVoucher(String code, long sampleSubtotal, NumberFormat vnd, List<String> lines, String template) {
        try {
            String raw = promotionClient.get()
                    .uri("/api/vouchers/validate?code={code}&subtotal={subtotal}", code, sampleSubtotal)
                    .retrieve()
                    .body(String.class);
            if (!StringUtils.hasText(raw)) return null;
            JsonNode node = objectMapper.readTree(raw);
            boolean valid = node.path("valid").asBoolean(false);
            if (valid) {
                long discount = node.path("discountAmount").asLong(0L);
                lines.add(String.format(template, vnd.format(discount)));
            }
            return valid;
        } catch (Exception ex) {
            log.debug("Live voucher probe skipped for {}: {}", code, ex.getMessage());
            return null;
        }
    }
}
