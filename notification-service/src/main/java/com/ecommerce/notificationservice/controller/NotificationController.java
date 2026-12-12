package com.ecommerce.notificationservice.controller;

import com.ecommerce.notificationservice.service.NotificationService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@RestController
public class NotificationController {
    private final NotificationService notifications;
    private final byte[] internalKey;

    public NotificationController(NotificationService notifications,
                                  @Value("${duot.store.stock.key:}") String internalKey) {
        this.notifications = notifications;
        this.internalKey = internalKey.getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/api/notifications")
    public List<NotificationService.NotificationLog> mine(Authentication auth) {
        return notifications.list(auth.getName());
    }

    @GetMapping("/api/notifications/all")
    @PreAuthorize("hasAuthority('ADMIN')")
    public List<NotificationService.NotificationLog> all() {
        return notifications.list(null);
    }

    @PostMapping("/internal/notifications/send")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public NotificationService.NotificationLog send(@RequestHeader("X-Internal-Key") String key,
                                                    @RequestBody @Valid NotificationService.SendRequest body) {
        authorize(key);
        return notifications.send(body);
    }

    private void authorize(String key) {
        if (internalKey.length == 0 || !MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
