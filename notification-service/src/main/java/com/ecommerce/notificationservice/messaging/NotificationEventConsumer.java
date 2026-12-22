package com.ecommerce.notificationservice.messaging;

import com.ecommerce.notificationservice.service.NotificationService;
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
public class NotificationEventConsumer {
    private static final Logger log = LoggerFactory.getLogger(NotificationEventConsumer.class);

    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public NotificationEventConsumer(NotificationService notificationService, ObjectMapper objectMapper) {
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record NotificationEvent(String eventId, String recipient, String subject, String body, String eventType) {}

    @RetryableTopic(
            attempts = "3",
            backoff = @Backoff(delay = 1000, multiplier = 2.0),
            dltTopicSuffix = ".DLT",
            autoCreateTopics = "true"
    )
    @KafkaListener(topics = NotificationKafkaConfig.NOTIFICATION_EVENTS_TOPIC, groupId = "notification-service")
    public void consume(String payload) throws Exception {
        NotificationEvent event = objectMapper.readValue(payload, NotificationEvent.class);
        if (event.recipient() == null || event.recipient().isBlank()
                || event.subject() == null || event.subject().isBlank()
                || event.body() == null || event.body().isBlank()) {
            log.warn("Ignoring malformed notification event: {}", event.eventId());
            return;
        }
        notificationService.sendForEvent(
                event.eventId(),
                new NotificationService.SendRequest(event.recipient(), event.subject(), event.body(), event.eventType())
        );
    }

    @DltHandler
    public void handleDlt(String payload,
                          @Header(value = KafkaHeaders.ORIGINAL_TOPIC, required = false) String topic,
                          @Header(value = KafkaHeaders.EXCEPTION_MESSAGE, required = false) String errorMessage) {
        log.error("Notification event routed to DLT topic={} reason={}", topic, errorMessage);
        try {
            NotificationEvent event = objectMapper.readValue(payload, NotificationEvent.class);
            if (event.recipient() != null && event.subject() != null && event.body() != null) {
                notificationService.recordDeadLetter(
                        event.eventId(),
                        new NotificationService.SendRequest(event.recipient(), event.subject(), event.body(), event.eventType()),
                        errorMessage
                );
            }
        } catch (Exception ex) {
            log.error("Failed to record DLT notification payload: {}", ex.getMessage());
        }
    }
}
