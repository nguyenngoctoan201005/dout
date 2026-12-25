package com.ecommerce.aiservice.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Component
public class AiProperties {

    private final String openrouterApiKey;
    private final String openrouterModel;
    private final String openrouterBaseUrl;
    private final String ollamaBaseUrl;
    private final String ollamaEmbeddingModel;
    private final String productUrl;
    private final String promotionUrl;
    private final String orderUrl;
    private final String warrantyUrl;
    private final String internalKey;
    private final boolean autoIndexOnStartup;

    public AiProperties(
            String openrouterApiKey,
            String openrouterModel,
            String openrouterBaseUrl,
            String ollamaBaseUrl,
            String ollamaEmbeddingModel,
            String productUrl,
            String promotionUrl,
            String orderUrl,
            String internalKey,
            boolean autoIndexOnStartup) {
        this(
                openrouterApiKey,
                openrouterModel,
                openrouterBaseUrl,
                ollamaBaseUrl,
                ollamaEmbeddingModel,
                productUrl,
                promotionUrl,
                orderUrl,
                "http://warranty-service:8090/warranty",
                internalKey,
                autoIndexOnStartup
        );
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AiProperties(
            @Value("${duot.store.ai.openrouter-api-key:}") String openrouterApiKey,
            @Value("${duot.store.ai.openrouter-model:}") String openrouterModel,
            @Value("${duot.store.ai.openrouter-base-url:https://openrouter.ai/api}") String openrouterBaseUrl,
            @Value("${duot.store.ai.ollama-base-url:http://host.docker.internal:11434}") String ollamaBaseUrl,
            @Value("${duot.store.ai.ollama-embedding-model:bge-m3:latest}") String ollamaEmbeddingModel,
            @Value("${duot.store.product.url:http://product-service:8086/product}") String productUrl,
            @Value("${duot.store.promotion.url:http://promotion-service:8087/promotion}") String promotionUrl,
            @Value("${duot.store.order.url:http://order-service:8084/order}") String orderUrl,
            @Value("${duot.store.warranty.url:http://warranty-service:8090/warranty}") String warrantyUrl,
            @Value("${duot.store.stock.key:}") String internalKey,
            @Value("${duot.store.ai.auto-index-on-startup:true}") boolean autoIndexOnStartup) {
        this.openrouterApiKey = openrouterApiKey == null ? "" : openrouterApiKey.trim();
        this.openrouterModel = openrouterModel == null ? "" : openrouterModel.trim();
        this.openrouterBaseUrl = openrouterBaseUrl;
        this.ollamaBaseUrl = ollamaBaseUrl;
        this.ollamaEmbeddingModel = ollamaEmbeddingModel;
        this.productUrl = productUrl;
        this.promotionUrl = promotionUrl;
        this.orderUrl = orderUrl;
        this.warrantyUrl = warrantyUrl;
        this.internalKey = internalKey == null ? "" : internalKey;
        this.autoIndexOnStartup = autoIndexOnStartup;
    }

    public boolean isOpenRouterConfigured() {
        if (!StringUtils.hasText(openrouterApiKey)) {
            return false;
        }
        String lower = openrouterApiKey.toLowerCase();
        return !lower.startsWith("not-configured") && !lower.startsWith("placeholder") && !lower.startsWith("your-");
    }

    public String resolvedChatModel() {
        return StringUtils.hasText(openrouterModel) ? openrouterModel : "google/gemini-2.0-flash-001";
    }

    public String openrouterApiKey() { return openrouterApiKey; }
    public String openrouterModel() { return openrouterModel; }
    public String openrouterBaseUrl() { return openrouterBaseUrl; }
    public String ollamaBaseUrl() { return ollamaBaseUrl; }
    public String ollamaEmbeddingModel() { return ollamaEmbeddingModel; }
    public String productUrl() { return productUrl; }
    public String promotionUrl() { return promotionUrl; }
    public String orderUrl() { return orderUrl; }
    public String warrantyUrl() { return warrantyUrl; }
    public String internalKey() { return internalKey; }
    public boolean autoIndexOnStartup() { return autoIndexOnStartup; }
}
