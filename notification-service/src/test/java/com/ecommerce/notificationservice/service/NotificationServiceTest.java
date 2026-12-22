package com.ecommerce.notificationservice.service;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    @Mock
    private JavaMailSender mailSender;

    @Test
    void resolveEmailHandlesBothUsernamesAndEmails() {
        assertThat(NotificationService.resolveEmail("testuser")).isEqualTo("testuser@duotstore.local");
        assertThat(NotificationService.resolveEmail("alice@example.com")).isEqualTo("alice@example.com");
    }

    @Test
    void sendDeliversHtmlEmailAndRecordsLog() {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        when(jdbc.queryForObject(contains("insert into notification_logs"), eq(Long.class),
                isNull(), eq("testuser"), eq("testuser@duotstore.local"), eq("ORDER"),
                eq("Order #1"), eq("Placed"), eq("SENT"), isNull()))
                .thenReturn(10L);

        var service = new NotificationService(jdbc, mailSender, "no-reply@duotstore.local", true);
        NotificationService.NotificationLog log = service.send(
                new NotificationService.SendRequest("testuser", "Order #1", "Placed", "ORDER"));

        assertThat(log.id()).isEqualTo(10L);
        assertThat(log.status()).isEqualTo("SENT");
        verify(mailSender).send(mimeMessage);
    }

    @Test
    void sendForEventSkipsDuplicateEventId() {
        when(jdbc.queryForObject(contains("where event_id = ?"), eq(Integer.class), eq("evt-dup")))
                .thenReturn(1);

        var service = new NotificationService(jdbc, mailSender, "no-reply@duotstore.local", true);
        NotificationService.NotificationLog result = service.sendForEvent(
                "evt-dup",
                new NotificationService.SendRequest("testuser", "Order #1", "Placed", "ORDER"));

        assertThat(result).isNull();
        verifyNoInteractions(mailSender);
    }
}
