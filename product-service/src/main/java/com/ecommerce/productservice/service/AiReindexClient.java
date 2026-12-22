package com.ecommerce.productservice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.concurrent.CompletableFuture;

@Component
public class AiReindexClient {
    private static final Logger log = LoggerFactory.getLogger(AiReindexClient.class);

    private final RestClient client;
    private final boolean enabled;

    public AiReindexClient(RestClient.Builder builder,
                           @Value("${duot.store.ai.url:http://ai-service:8092/ai}") String aiUrl,
                           @Value("${duot.store.stock.key:}") String internalKey) {
        this.enabled = StringUtils.hasText(aiUrl) && StringUtils.hasText(internalKey);
        this.client = builder.clone()
                .baseUrl(aiUrl)
                .defaultHeader("X-Internal-Key", internalKey)
                .build();
    }

    public void triggerAsync() {
        if (!enabled) return;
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
        if (!enabled || productId == null) return;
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
        if (!enabled || productId == null) return;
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
}
