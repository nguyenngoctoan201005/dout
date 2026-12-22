package com.ecommerce.aiservice.messaging;

import com.ecommerce.aiservice.service.KnowledgeIngestionService;
import com.ecommerce.aiservice.service.RagChatService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class CatalogEventConsumerTest {

    @Mock
    private KnowledgeIngestionService ingestionService;

    @Mock
    private RagChatService ragChatService;

    @Test
    void consumeReindexesProductOnUpsertEvent() throws Exception {
        var consumer = new CatalogEventConsumer(ingestionService, ragChatService, new ObjectMapper());
        consumer.consume("""
                {"eventId":"evt-1","productId":55,"action":"UPSERT"}
                """);

        verify(ragChatService).invalidateCatalogCache();
        verify(ingestionService).reindexProduct(55);
    }

    @Test
    void consumeDeletesProductVectorOnDeleteEvent() throws Exception {
        var consumer = new CatalogEventConsumer(ingestionService, ragChatService, new ObjectMapper());
        consumer.consume("""
                {"eventId":"evt-2","productId":55,"action":"DELETE"}
                """);

        verify(ragChatService).invalidateCatalogCache();
        verify(ingestionService).deleteProduct(55);
    }
}
