package com.ecommerce.aiservice.messaging;

import com.ecommerce.aiservice.service.KnowledgeIngestionService;
import com.ecommerce.aiservice.service.RagChatService;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.DltHandler;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "duot.store.kafka.enabled", havingValue = "true")
public class CatalogEventConsumer {
    private static final Logger log = LoggerFactory.getLogger(CatalogEventConsumer.class);

    private final KnowledgeIngestionService ingestionService;
    private final RagChatService ragChatService;
    private final ObjectMapper objectMapper;

    public CatalogEventConsumer(KnowledgeIngestionService ingestionService,
                                RagChatService ragChatService,
                                ObjectMapper objectMapper) {
        this.ingestionService = ingestionService;
        this.ragChatService = ragChatService;
        this.objectMapper = objectMapper;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CatalogChangedEvent(String eventId, Integer productId, String action) {}

    @RetryableTopic(
            attempts = "3",
            backoff = @Backoff(delay = 2000, multiplier = 2.0),
            dltTopicSuffix = ".DLT",
            autoCreateTopics = "true"
    )
    @KafkaListener(topics = AiKafkaConfig.CATALOG_CHANGED_TOPIC, groupId = "ai-service")
    public void consume(String payload) throws Exception {
        CatalogChangedEvent event = objectMapper.readValue(payload, CatalogChangedEvent.class);
        if (event.productId() == null || event.productId() <= 0) {
            return;
        }
        ragChatService.invalidateCatalogCache();
        if ("DELETE".equalsIgnoreCase(event.action())) {
            ingestionService.deleteProduct(event.productId());
            log.info("Deleted productId={} from AI vector store via Kafka eventId={}", event.productId(), event.eventId());
        } else {
            ingestionService.reindexProduct(event.productId());
            log.info("Reindexed productId={} in AI vector store via Kafka eventId={}", event.productId(), event.eventId());
        }
    }

    @DltHandler
    public void handleDlt(String payload,
                          @Header(value = KafkaHeaders.ORIGINAL_TOPIC, required = false) String topic,
                          @Header(value = KafkaHeaders.EXCEPTION_MESSAGE, required = false) String errorMessage) {
        log.error("AI catalog event routed to DLT topic={} reason={} payload={}", topic, errorMessage, payload);
    }
}
