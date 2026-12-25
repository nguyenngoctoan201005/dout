package com.ecommerce.aiservice.service;

import com.ecommerce.aiservice.config.AiProperties;
import com.ecommerce.aiservice.dto.AiDtos.AiStatusResponse;
import com.ecommerce.aiservice.dto.AiDtos.CatalogProduct;
import com.ecommerce.aiservice.dto.AiDtos.PolicyDoc;
import com.ecommerce.aiservice.dto.AiDtos.ProductReviewItem;
import com.ecommerce.aiservice.dto.AiDtos.ReindexResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class KnowledgeIngestionService {
    private static final Logger log = LoggerFactory.getLogger(KnowledgeIngestionService.class);

    private final VectorStore vectorStore;
    private final JdbcTemplate jdbc;
    private final CatalogKnowledgeClient catalogClient;
    private final AiProperties props;
    private final ObjectMapper objectMapper;
    private final RestClient ollamaHealthClient;
    private final AtomicReference<OffsetDateTime> lastIndexedAt = new AtomicReference<>();

    public KnowledgeIngestionService(
            VectorStore vectorStore,
            JdbcTemplate jdbc,
            CatalogKnowledgeClient catalogClient,
            AiProperties props,
            ObjectMapper objectMapper,
            RestClient.Builder restClientBuilder) {
        this.vectorStore = vectorStore;
        this.jdbc = jdbc;
        this.catalogClient = catalogClient;
        this.props = props;
        this.objectMapper = objectMapper;
        this.ollamaHealthClient = restClientBuilder.clone().baseUrl(props.ollamaBaseUrl()).build();
    }

    @Async
    @EventListener(ApplicationReadyEvent.class)
    public void onStartupAutoIndex() {
        if (!props.autoIndexOnStartup()) {
            return;
        }
        long existingProducts = countDocuments("product");
        if (existingProducts > 0) {
            log.info("Vector store already has {} product documents; skipping startup reindex.", existingProducts);
            return;
        }
        // Give product-service a brief window if docker compose starts services concurrently
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                if (!isOllamaReachable()) {
                    log.warn("Ollama at {} is not reachable yet (attempt {}/3); skipping auto-index.",
                            props.ollamaBaseUrl(), attempt);
                    Thread.sleep(4000L);
                    continue;
                }
                ReindexResponse res = reindexAll();
                if (res.productsIndexed() > 0) {
                    log.info("Startup RAG auto-index finished: {} products + {} policies in {} ms",
                            res.productsIndexed(), res.policiesIndexed(), res.durationMs());
                    return;
                }
                Thread.sleep(4000L);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception ex) {
                log.warn("Startup RAG auto-index attempt {}/3 failed: {}", attempt, ex.getMessage());
            }
        }
    }

    public synchronized ReindexResponse reindexAll() {
        long start = System.currentTimeMillis();
        List<CatalogProduct> products = catalogClient.fetchAllProducts();
        List<PolicyDoc> policies = catalogClient.storePolicies();

        List<Document> docs = new ArrayList<>(products.size() + policies.size());
        Set<String> validIds = new HashSet<>(products.size() + policies.size());
        for (CatalogProduct product : products) {
            List<ProductReviewItem> reviews = catalogClient.fetchRecentReviews(product.productId());
            Document doc = toProductDocument(product, reviews);
            docs.add(doc);
            validIds.add(doc.getId());
        }
        for (PolicyDoc policy : policies) {
            Document doc = toPolicyDocument(policy);
            docs.add(doc);
            validIds.add(doc.getId());
        }

        // Upsert new/updated embeddings FIRST so existing RAG vectors stay intact if Ollama fails.
        if (!docs.isEmpty()) {
            vectorStore.add(docs);
        }

        // Remove only stale document IDs after upsert succeeds (zero blackout, non-destructive).
        List<String> existingIds = jdbc.queryForList("SELECT id::text FROM vector_store", String.class);
        List<String> staleIds = existingIds.stream()
                .filter(id -> !validIds.contains(id))
                .toList();
        if (!staleIds.isEmpty()) {
            vectorStore.delete(staleIds);
        }

        lastIndexedAt.set(OffsetDateTime.now());
        long durationMs = System.currentTimeMillis() - start;
        return new ReindexResponse(products.size(), policies.size(), docs.size(), durationMs);
    }

    public synchronized ReindexResponse reindexProduct(int productId) {
        long start = System.currentTimeMillis();
        CatalogProduct product = catalogClient.fetchProductById(productId);
        if (product == null) {
            deleteProduct(productId);
            return new ReindexResponse(0, 0, 0, System.currentTimeMillis() - start);
        }
        List<ProductReviewItem> reviews = catalogClient.fetchRecentReviews(productId);
        Document doc = toProductDocument(product, reviews);
        vectorStore.add(List.of(doc));
        lastIndexedAt.set(OffsetDateTime.now());
        return new ReindexResponse(1, 0, 1, System.currentTimeMillis() - start);
    }

    public synchronized void deleteProduct(int productId) {
        vectorStore.delete(List.of(productDocumentId(productId)));
    }

    static String productDocumentId(int productId) {
        return UUID.nameUUIDFromBytes(("product:" + productId).getBytes(StandardCharsets.UTF_8)).toString();
    }

    public AiStatusResponse getStatus() {
        long total = countDocuments(null);
        long products = countDocuments("product");
        long policies = countDocuments("policy");
        return new AiStatusResponse(
                total,
                products,
                policies,
                props.ollamaEmbeddingModel(),
                props.resolvedChatModel(),
                props.isOpenRouterConfigured(),
                isOllamaReachable(),
                lastIndexedAt.get()
        );
    }

    public boolean isOllamaReachable() {
        try {
            String body = ollamaHealthClient.get()
                    .uri("/api/tags")
                    .retrieve()
                    .body(String.class);
            return body != null;
        } catch (Exception ex) {
            return false;
        }
    }

    private long countDocuments(String typeFilter) {
        try {
            Long count;
            if (typeFilter == null) {
                count = jdbc.queryForObject("SELECT COUNT(*) FROM vector_store", Long.class);
            } else {
                count = jdbc.queryForObject(
                        "SELECT COUNT(*) FROM vector_store WHERE metadata->>'type' = ?",
                        Long.class,
                        typeFilter
                );
            }
            return count == null ? 0L : count;
        } catch (Exception ex) {
            return 0L;
        }
    }

    Document toProductDocument(CatalogProduct p, List<ProductReviewItem> reviews) {
        StringBuilder sb = new StringBuilder();
        sb.append("Laptop: ").append(p.productTitle()).append('\n');
        if (StringUtils.hasText(p.brand())) {
            sb.append("Thương hiệu / Hãng: ").append(p.brand()).append('\n');
        }
        if (p.category() != null && StringUtils.hasText(p.category().categoryTitle())) {
            sb.append("Danh mục: ").append(p.category().categoryTitle()).append('\n');
        }
        if (p.priceUnit() != null) {
            NumberFormat vnd = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
            sb.append("Giá bán: ").append(vnd.format(p.priceUnit())).append(" VND");
            if (p.originalPrice() != null && p.originalPrice().compareTo(p.priceUnit()) > 0) {
                sb.append(" (Giá gốc: ").append(vnd.format(p.originalPrice())).append(" VND)");
            }
            sb.append('\n');
        }
        sb.append("Tồn kho: ").append(p.quantity() != null && p.quantity() > 0 ? p.quantity() + " máy có sẵn" : "Hết hàng").append('\n');
        if (StringUtils.hasText(p.cpu())) sb.append("CPU: ").append(p.cpu()).append('\n');
        if (StringUtils.hasText(p.gpu())) sb.append("GPU: ").append(p.gpu()).append('\n');
        if (StringUtils.hasText(p.gpuType())) {
            sb.append("Loại card đồ họa: ")
                    .append("dedicated".equalsIgnoreCase(p.gpuType()) ? "Card đồ họa rời (Gaming / Đồ họa)" : "Card đồ họa tích hợp (Văn phòng / Học tập)")
                    .append('\n');
        }
        if (p.ramGb() != null) sb.append("RAM: ").append(p.ramGb()).append(" GB\n");
        if (p.ssdGb() != null) sb.append("Ổ cứng SSD: ").append(p.ssdGb()).append(" GB NVMe\n");
        if (StringUtils.hasText(p.screen())) sb.append("Màn hình: ").append(p.screen()).append('\n');
        if (p.warrantyMonths() != null) sb.append("Bảo hành: ").append(p.warrantyMonths()).append(" tháng\n");
        if (p.reviewCount() != null && p.reviewCount() > 0 && p.averageRating() != null) {
            sb.append("Đánh giá: ").append(String.format(Locale.US, "%.1f", p.averageRating()))
                    .append("/5 (").append(p.reviewCount()).append(" lượt)\n");
        }
        if (StringUtils.hasText(p.description())) {
            sb.append("Mô tả chi tiết: ").append(p.description().trim()).append('\n');
        }
        appendSpecsJson(sb, p.specsJson());
        if (!reviews.isEmpty()) {
            sb.append("Nhận xét khách hàng:\n");
            for (ProductReviewItem rev : reviews) {
                sb.append("- ").append(rev.rating()).append(" sao: ").append(rev.comment()).append('\n');
            }
        }

        Map<String, Object> metadata = new HashMap<>();
        metadata.put("type", "product");
        metadata.put("productId", p.productId());
        metadata.put("title", p.productTitle());
        if (StringUtils.hasText(p.brand())) metadata.put("brand", p.brand());
        if (p.priceUnit() != null) metadata.put("priceUnit", p.priceUnit().doubleValue());
        if (p.ramGb() != null) metadata.put("ramGb", p.ramGb());
        if (p.ssdGb() != null) metadata.put("ssdGb", p.ssdGb());
        if (StringUtils.hasText(p.gpuType())) metadata.put("gpuType", p.gpuType());
        metadata.put("inStock", p.quantity() != null && p.quantity() > 0);
        Double weightKg = extractWeightKg(p.specsJson());
        if (weightKg != null) {
            metadata.put("weightKg", weightKg);
        }

        String id = productDocumentId(p.productId());
        return new Document(id, sb.toString(), metadata);
    }

    public void saveFeedback(String rating, String query, String answer, String retrievalMode, Integer productId, String comment) {
        try {
            jdbc.update("""
                    INSERT INTO ai_chat_feedback (rating, user_query, assistant_answer, retrieval_mode, product_id, comment)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    rating.trim().toUpperCase(Locale.ROOT),
                    query,
                    answer,
                    retrievalMode,
                    productId,
                    comment
            );
        } catch (Exception ex) {
            log.warn("Could not persist AI chat feedback: {}", ex.getMessage());
        }
    }

    private Double extractWeightKg(String specsJson) {
        if (!StringUtils.hasText(specsJson)) return null;
        try {
            JsonNode node = objectMapper.readTree(specsJson);
            if (node.hasNonNull("weight")) {
                String raw = node.get("weight").asText("").replace(',', '.');
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*kg", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(raw);
                if (m.find()) {
                    return Double.parseDouble(m.group(1));
                }
            }
        } catch (Exception ignored) {
            // ignore malformed JSON
        }
        return null;
    }

    Document toPolicyDocument(PolicyDoc policy) {
        Map<String, Object> metadata = new HashMap<>();
        metadata.put("type", "policy");
        metadata.put("policyId", policy.id());
        metadata.put("title", policy.title());

        String id = UUID.nameUUIDFromBytes(("policy:" + policy.id()).getBytes(StandardCharsets.UTF_8)).toString();
        return new Document(id, policy.title() + "\n" + policy.content(), metadata);
    }

    private void appendSpecsJson(StringBuilder sb, String specsJson) {
        if (!StringUtils.hasText(specsJson)) return;
        try {
            JsonNode node = objectMapper.readTree(specsJson);
            if (node.hasNonNull("weight")) sb.append("Trọng lượng: ").append(node.get("weight").asText()).append('\n');
            if (node.hasNonNull("battery")) sb.append("Pin: ").append(node.get("battery").asText()).append('\n');
            if (node.hasNonNull("os")) sb.append("Hệ điều hành: ").append(node.get("os").asText()).append('\n');
            if (node.hasNonNull("ports")) sb.append("Cổng kết nối: ").append(node.get("ports").asText()).append('\n');
            if (node.has("highlights") && node.get("highlights").isArray()) {
                sb.append("Điểm nổi bật:\n");
                for (JsonNode item : node.get("highlights")) {
                    sb.append("- ").append(item.asText()).append('\n');
                }
            }
        } catch (Exception ignored) {
            // ignore malformed JSON
        }
    }
}
