package com.ecommerce.notificationservice.messaging;

import com.ecommerce.notificationservice.service.NotificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class NotificationEventConsumerTest {

    @Mock
    private NotificationService notificationService;

    @Test
    void consumeDelegatesToIdempotentSendForEvent() throws Exception {
        var consumer = new NotificationEventConsumer(notificationService, new ObjectMapper());
        String json = """
                {"eventId":"evt-123","recipient":"testuser","subject":"Order #5","body":"Placed","eventType":"ORDER_PLACED"}
                """;

        consumer.consume(json);

        verify(notificationService).sendForEvent(
                eq("evt-123"),
                argThat(req -> "testuser".equals(req.recipient())
                        && "Order #5".equals(req.subject())
                        && "ORDER_PLACED".equals(req.eventType()))
        );
    }

    @Test
    void handleDltPersistsFailedAuditRecord() {
        var consumer = new NotificationEventConsumer(notificationService, new ObjectMapper());
        String json = """
                {"eventId":"evt-999","recipient":"testuser","subject":"Order #9","body":"Body","eventType":"PAYMENT"}
                """;

        consumer.handleDlt(json, "notification.events", "SMTP unreachable");

        verify(notificationService).recordDeadLetter(
                eq("evt-999"),
                argThat(req -> "testuser".equals(req.recipient()) && "Order #9".equals(req.subject())),
                eq("SMTP unreachable")
        );
    }
}
