package com.ecommerce.notificationservice.service;

import jakarta.mail.internet.MimeMessage;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;

@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final JdbcTemplate jdbc;
    private final JavaMailSender mailSender;
    private final String fromAddress;
    private final boolean mailEnabled;

    public NotificationService(JdbcTemplate jdbc,
                               JavaMailSender mailSender,
                               @Value("${duot.store.mail.from:no-reply@duotstore.local}") String fromAddress,
                               @Value("${duot.store.mail.enabled:true}") boolean mailEnabled) {
        this.jdbc = jdbc;
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
        this.mailEnabled = mailEnabled;
    }

    public record SendRequest(
            @NotBlank @Size(max = 255) String recipient,
            @NotBlank @Size(max = 255) String subject,
            @NotBlank @Size(max = 4000) String body,
            @Size(max = 40) String eventType) {}

    public record NotificationLog(long id, String recipient, String recipientEmail, String eventType,
                                  String subject, String body, String status, String errorMessage,
                                  OffsetDateTime createdAt) {}

    private static final RowMapper<NotificationLog> MAPPER = (rs, n) -> new NotificationLog(
            rs.getLong("id"),
            rs.getString("recipient"),
            rs.getString("recipient_email"),
            rs.getString("event_type"),
            rs.getString("subject"),
            rs.getString("body"),
            rs.getString("status"),
            rs.getString("error_message"),
            rs.getObject("created_at", OffsetDateTime.class)
    );

    public List<NotificationLog> list(String recipient) {
        return recipient == null
                ? jdbc.query("select * from notification_logs order by id desc limit 200", MAPPER)
                : jdbc.query("select * from notification_logs where recipient = ? order by id desc limit 100", MAPPER, recipient);
    }

    public NotificationLog send(SendRequest req) {
        return sendInternal(null, req, false);
    }

    /**
     * Idempotent entry point for Kafka consumers: skips already-processed {@code eventId}s
     * and propagates transient SMTP failures so {@code @RetryableTopic} can retry / route to DLT.
     */
    public NotificationLog sendForEvent(String eventId, SendRequest req) {
        if (eventId != null && !eventId.isBlank()) {
            Integer count = jdbc.queryForObject(
                    "select count(*) from notification_logs where event_id = ?", Integer.class, eventId);
            if (count != null && count > 0) {
                log.info("Skipping duplicate notification eventId={}", eventId);
                return null;
            }
        }
        return sendInternal(eventId, req, true);
    }

    public void recordDeadLetter(String eventId, SendRequest req, String reason) {
        String eventType = (req.eventType() == null || req.eventType().isBlank()) ? "GENERAL" : req.eventType().trim();
        String email = resolveEmail(req.recipient());
        String truncated = reason != null && reason.length() > 490 ? reason.substring(0, 490) : reason;
        jdbc.update("""
                insert into notification_logs (event_id, recipient, recipient_email, event_type, subject, body, status, error_message)
                values (?, ?, ?, ?, ?, ?, 'FAILED', ?)
                on conflict (event_id) where event_id is not null do nothing
                """, eventId, req.recipient(), email, eventType, req.subject(), req.body(), truncated);
    }

    private NotificationLog sendInternal(String eventId, SendRequest req, boolean throwOnMailFailure) {
        String eventType = (req.eventType() == null || req.eventType().isBlank()) ? "GENERAL" : req.eventType().trim();
        String email = resolveEmail(req.recipient());
        String status = "SENT";
        String error = null;

        if (mailEnabled) {
            try {
                MimeMessage message = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
                helper.setFrom(fromAddress);
                helper.setTo(email);
                helper.setSubject("[DuoT Store] " + req.subject());
                helper.setText(renderHtml(req.subject(), req.body(), eventType), true);
                mailSender.send(message);
                log.info("Email sent to={} event={} subject={}", email, eventType, req.subject());
            } catch (Exception ex) {
                if (throwOnMailFailure) {
                    throw new IllegalStateException("Email delivery failed to " + email, ex);
                }
                status = "FAILED";
                error = ex.getMessage();
                if (error != null && error.length() > 490) {
                    error = error.substring(0, 490);
                }
                log.warn("Email delivery failed to={} reason={}", email, error);
            }
        } else {
            status = "SKIPPED";
        }

        Long id = jdbc.queryForObject("""
                insert into notification_logs (event_id, recipient, recipient_email, event_type, subject, body, status, error_message)
                values (?, ?, ?, ?, ?, ?, ?, ?)
                returning id
                """, Long.class, eventId, req.recipient(), email, eventType, req.subject(), req.body(), status, error);
        return new NotificationLog(id == null ? 0L : id, req.recipient(), email, eventType,
                req.subject(), req.body(), status, error, OffsetDateTime.now());
    }

    public static String resolveEmail(String recipient) {
        String clean = recipient.trim();
        if (clean.contains("@")) {
            return clean;
        }
        return clean.replaceAll("[^A-Za-z0-9._-]", "_") + "@duotstore.local";
    }

    private static String renderHtml(String subject, String body, String eventType) {
        String safeSubject = HtmlUtils.htmlEscape(subject);
        String safeBody = HtmlUtils.htmlEscape(body).replace("\n", "<br/>");
        String safeEvent = HtmlUtils.htmlEscape(eventType);
        return """
                <div style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#f8fafc;padding:24px;">
                  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
                    <div style="background:linear-gradient(90deg,#0284c7,#2563eb);padding:20px 24px;color:#ffffff;">
                      <div style="font-size:18px;font-weight:800;">DuoT Store</div>
                      <div style="font-size:12px;opacity:0.9;margin-top:4px;">%s</div>
                    </div>
                    <div style="padding:24px;color:#0f172a;">
                      <h2 style="margin:0 0 12px 0;font-size:18px;">%s</h2>
                      <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">%s</p>
                    </div>
                    <div style="padding:14px 24px;background:#f1f5f9;font-size:12px;color:#64748b;">
                      Email tự động từ hệ thống DuoT Store Microservices.
                    </div>
                  </div>
                </div>
                """.formatted(safeEvent, safeSubject, safeBody);
    }
}
