package com.ecommerce.productservice.service;

import com.ecommerce.productservice.messaging.ProductKafkaConfig;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Component
public class AiReindexClient {
    private static final Logger log = LoggerFactory.getLogger(AiReindexClient.class);

    private final RestClient client;
    private final boolean restEnabled;
    private final ObjectMapper objectMapper;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final boolean kafkaEnabled;

    public AiReindexClient(RestClient.Builder builder, String aiUrl, String internalKey) {
        this(builder, new ObjectMapper(), null, false, aiUrl, internalKey);
    }

    @Autowired
    public AiReindexClient(RestClient.Builder builder,
                           ObjectMapper objectMapper,
                           @Autowired(required = false) KafkaTemplate<String, String> kafkaTemplate,
                           @Value("${duot.store.kafka.enabled:false}") boolean kafkaEnabled,
                           @Value("${duot.store.ai.url:http://ai-service:8092/ai}") String aiUrl,
                           @Value("${duot.store.stock.key:}") String internalKey) {
        this.objectMapper = objectMapper;
        this.kafkaTemplate = kafkaTemplate;
        this.kafkaEnabled = kafkaEnabled;
        this.restEnabled = StringUtils.hasText(aiUrl) && StringUtils.hasText(internalKey);
        this.client = builder.clone()
                .baseUrl(aiUrl)
                .defaultHeader("X-Internal-Key", internalKey)
                .build();
    }

    public void triggerAsync() {
        if (!restEnabled) return;
        CompletableFuture.runAsync(() -> {
            try {
                client.post()
                        .uri("/internal/ai/reindex")
                        .retrieve()
                        .toBodilessEntity();
                log.debug("Triggered async AI vector store reindex");
            } catch (Exception ex) {
                log.warn("Best-effort AI reindex trigger failed: {}", ex.getMessage());
            }
        });
    }

    public void triggerProductAsync(Integer productId) {
        if (productId == null) return;
        if (publishCatalogEvent(productId, "UPSERT")) return;
        if (!restEnabled) return;
        CompletableFuture.runAsync(() -> {
            try {
                client.post()
                        .uri("/internal/ai/reindex/{productId}", productId)
                        .retrieve()
                        .toBodilessEntity();
                log.debug("Triggered async AI vector store upsert for productId={}", productId);
            } catch (Exception ex) {
                log.warn("Best-effort AI product reindex failed productId={}: {}", productId, ex.getMessage());
            }
        });
    }

    public void triggerDeleteAsync(Integer productId) {
        if (productId == null) return;
        if (publishCatalogEvent(productId, "DELETE")) return;
        if (!restEnabled) return;
        CompletableFuture.runAsync(() -> {
            try {
                client.delete()
                        .uri("/internal/ai/reindex/{productId}", productId)
                        .retrieve()
                        .toBodilessEntity();
                log.debug("Triggered async AI vector store delete for productId={}", productId);
            } catch (Exception ex) {
                log.warn("Best-effort AI product delete failed productId={}: {}", productId, ex.getMessage());
            }
        });
    }

    private boolean publishCatalogEvent(Integer productId, String action) {
        if (!kafkaEnabled || kafkaTemplate == null) {
            return false;
        }
        try {
            String payload = objectMapper.writeValueAsString(Map.of(
                    "eventId", UUID.randomUUID().toString(),
                    "productId", productId,
                    "action", action,
                    "occurredAt", OffsetDateTime.now().toString()
            ));
            kafkaTemplate.send(ProductKafkaConfig.CATALOG_CHANGED_TOPIC, String.valueOf(productId), payload);
            return true;
        } catch (Exception ex) {
            log.warn("Kafka catalog-changed publish failed, falling back to REST productId={} action={}: {}",
                    productId, action, ex.getMessage());
            return false;
        }
    }
}
