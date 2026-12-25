package com.ecommerce.aiservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

public final class AiDtos {
    private AiDtos() {}

    public record ChatTurn(
            @NotBlank String role,
            @NotBlank @Size(max = 8000) String content
    ) {}

    public record ChatRequest(
            @NotBlank @Size(max = 1500) String message,
            @Size(max = 20) List<@NotNull @Valid ChatTurn> history,
            @PositiveOrZero BigDecimal minPrice,
            @PositiveOrZero BigDecimal maxPrice,
            @Positive Integer minRamGb,
            @Positive Integer minSsdGb,
            @Positive Integer currentProductId
    ) {
        public ChatRequest(
                String message,
                List<ChatTurn> history,
                BigDecimal maxPrice,
                Integer minRamGb) {
            this(message, history, null, maxPrice, minRamGb, null, null);
        }
    }

    public record RecommendedProduct(
            int productId,
            String productTitle,
            String brand,
            BigDecimal priceUnit,
            BigDecimal originalPrice,
            String imageUrl,
            String cpu,
            String gpu,
            Integer ramGb,
            Integer ssdGb,
            String screen,
            int quantity
    ) {}

    public record RagSourceItem(
            String title,
            String type,
            Integer productId,
            double score,
            String matchedBy
    ) {}

    public record RagTrace(
            String retrievalMode,
            String originalQuery,
            String rewrittenQuery,
            Map<String, Object> appliedFilters,
            long retrievalLatencyMs,
            int vectorHits,
            int lexicalHits,
            List<RagSourceItem> topSources
    ) {}

    public record ChatResponse(
            String answer,
            List<RecommendedProduct> recommendedProducts,
            List<String> sources,
            List<String> suggestedQuestions,
            String retrievalMode,
            String model,
            boolean llmConfigured,
            RagTrace ragTrace
    ) {
        public ChatResponse(
                String answer,
                List<RecommendedProduct> recommendedProducts,
                List<String> sources,
                String retrievalMode,
                String model,
                boolean llmConfigured,
                RagTrace ragTrace) {
            this(answer, recommendedProducts, sources, List.of(), retrievalMode, model, llmConfigured, ragTrace);
        }
    }

    public record FeedbackRequest(
            @NotBlank @jakarta.validation.constraints.Pattern(regexp = "(?i)UP|DOWN") String rating,
            @Size(max = 1500) String query,
            @Size(max = 8000) String answer,
            @Size(max = 40) String retrievalMode,
            @Positive Integer currentProductId,
            @Size(max = 500) String comment
    ) {}

    public record FeedbackResponse(
            boolean recorded,
            String rating
    ) {}

    public record AiStatusResponse(
            long indexedDocuments,
            long indexedProducts,
            long indexedPolicies,
            String embeddingModel,
            String chatModel,
            boolean openRouterConfigured,
            boolean ollamaReachable,
            OffsetDateTime lastIndexedAt
    ) {}

    public record ReindexResponse(
            int productsIndexed,
            int policiesIndexed,
            int totalDocuments,
            long durationMs
    ) {}

    public record CompareRequest(
            @jakarta.validation.constraints.NotEmpty
            @Size(min = 2, max = 3)
            List<@NotNull @Positive Integer> productIds,
            @Size(max = 300) String useCase
    ) {}

    public record CompareResponse(
            String analysis,
            String model,
            boolean llmConfigured
    ) {}

    public record GenerateDescriptionRequest(
            @NotBlank @Size(max = 200) String productTitle,
            @Size(max = 80) String brand,
            @Size(max = 120) String cpu,
            @Size(max = 120) String gpu,
            @Positive Integer ramGb,
            @Positive Integer ssdGb,
            @Size(max = 120) String screen,
            @PositiveOrZero BigDecimal priceUnit
    ) {}

    public record GenerateDescriptionResponse(
            String description,
            String model
    ) {}

    public record FitScores(
            int studyOffice,
            int codingDesign,
            int gaming
    ) {}

    public record ProductInsightsResponse(
            int productId,
            String summary,
            FitScores fitScores,
            int reviewCount,
            String model,
            boolean llmConfigured
    ) {}

    public record PolicyDoc(String id, String title, String content) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CatalogCategory(Integer categoryId, String categoryTitle) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CatalogProduct(
            int productId,
            String productTitle,
            String imageUrl,
            String sku,
            BigDecimal priceUnit,
            BigDecimal originalPrice,
            Double averageRating,
            Integer reviewCount,
            Integer warrantyMonths,
            String specsJson,
            Integer quantity,
            CatalogCategory category,
            String description,
            String brand,
            String cpu,
            String gpu,
            String gpuType,
            Integer ramGb,
            Integer ssdGb,
            String screen
    ) {
        public RecommendedProduct toRecommendation() {
            return new RecommendedProduct(
                    productId,
                    productTitle,
                    brand,
                    priceUnit,
                    originalPrice,
                    imageUrl,
                    cpu,
                    gpu,
                    ramGb,
                    ssdGb,
                    screen,
                    quantity == null ? 0 : quantity
            );
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CatalogPage(List<CatalogProduct> content, Boolean last, Integer totalPages) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ProductReviewItem(String authorName, int rating, String comment) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ReviewPage(List<ProductReviewItem> content) {}
}
