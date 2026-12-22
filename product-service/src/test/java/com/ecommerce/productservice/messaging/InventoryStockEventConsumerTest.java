package com.ecommerce.productservice.messaging;

import com.ecommerce.productservice.service.AiReindexClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.web.client.RestClient;

import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class InventoryStockEventConsumerTest {

    @Mock
    private JdbcTemplate jdbc;

    @Test
    void consumeAppliesCqrsStockProjectionUpdate() throws Exception {
        var consumer = new InventoryStockEventConsumer(jdbc, new ObjectMapper());
        String payload = """
                {"eventId":"evt-1","entries":[{"productId":15,"quantity":7}]}
                """;

        consumer.consume(payload);

        verify(jdbc).update(contains("update products set quantity = ?"), eq(7), eq(15));
    }

    @Test
    @SuppressWarnings("unchecked")
    void aiReindexClientPublishesUpsertAndDeleteEventsToKafka() {
        KafkaTemplate<String, String> kafkaTemplate = mock(KafkaTemplate.class);
        var client = new AiReindexClient(RestClient.builder(), new ObjectMapper(), kafkaTemplate, true,
                "http://ai-service:8092/ai", "secret");

        client.triggerProductAsync(42);
        client.triggerDeleteAsync(42);

        verify(kafkaTemplate).send(eq(ProductKafkaConfig.CATALOG_CHANGED_TOPIC), eq("42"), contains("\"action\":\"UPSERT\""));
        verify(kafkaTemplate).send(eq(ProductKafkaConfig.CATALOG_CHANGED_TOPIC), eq("42"), contains("\"action\":\"DELETE\""));
    }
}
