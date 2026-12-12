package com.ecommerce.productservice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Component
public class InventorySyncClient {
    private static final Logger log = LoggerFactory.getLogger(InventorySyncClient.class);

    private final RestClient client;

    public InventorySyncClient(RestClient.Builder builder,
                               @Value("${duot.store.inventory.url:http://inventory-service:8085/inventory}") String inventoryUrl,
                               @Value("${duot.store.stock.key:}") String stockKey) {
        this.client = builder.baseUrl(inventoryUrl).defaultHeader("X-Stock-Key", stockKey).build();
    }

    public void syncQuantity(Integer productId, Integer quantity) {
        if (productId == null || quantity == null) return;
        try {
            client.put()
                    .uri("/internal/stock/items/{id}", productId)
                    .body(Map.of("quantity", Math.max(0, quantity)))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Best-effort inventory sync failed productId={} reason={}", productId, ex.getMessage());
        }
    }
}
