package com.ecommerce.productservice.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.annotation.DltHandler;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@ConditionalOnProperty(name = "duot.store.kafka.enabled", havingValue = "true")
public class InventoryStockEventConsumer {
    private static final Logger log = LoggerFactory.getLogger(InventoryStockEventConsumer.class);

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public InventoryStockEventConsumer(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record StockEntry(int productId, int quantity) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record StockChangedEvent(String eventId, List<StockEntry> entries) {}

    @RetryableTopic(
            attempts = "3",
            backoff = @Backoff(delay = 1000, multiplier = 2.0),
            dltTopicSuffix = ".DLT",
            autoCreateTopics = "true"
    )
    @KafkaListener(topics = ProductKafkaConfig.STOCK_CHANGED_TOPIC, groupId = "product-service")
    @Transactional
    public void consume(String payload) throws Exception {
        StockChangedEvent event = objectMapper.readValue(payload, StockChangedEvent.class);
        if (event.entries() == null || event.entries().isEmpty()) {
            return;
        }
        for (StockEntry entry : event.entries()) {
            jdbc.update("""
                    update products set quantity = ?, version = version + 1
                    where product_id = ?
                    """, Math.max(0, entry.quantity()), entry.productId());
        }
        log.debug("CQRS stock projection synced from Kafka eventId={} count={}", event.eventId(), event.entries().size());
    }

    @DltHandler
    public void handleDlt(String payload,
                          @Header(value = KafkaHeaders.ORIGINAL_TOPIC, required = false) String topic,
                          @Header(value = KafkaHeaders.EXCEPTION_MESSAGE, required = false) String errorMessage) {
        log.error("Stock projection event routed to DLT topic={} reason={} payload={}", topic, errorMessage, payload);
    }
}
