package com.ecommerce.paymentservice.controller;

import com.ecommerce.paymentservice.service.PaymentService;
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
public class PaymentController {
    private final PaymentService payments;
    private final byte[] internalKey;
    private final boolean sandboxEnabled;

    public PaymentController(PaymentService payments,
                             @Value("${duot.store.stock.key:}") String internalKey,
                             @Value("${duot.store.payment.sandbox.enabled:false}") boolean sandboxEnabled) {
        this.payments = payments;
        this.internalKey = internalKey.getBytes(StandardCharsets.UTF_8);
        this.sandboxEnabled = sandboxEnabled;
    }

    @GetMapping("/api/payments")
    public List<PaymentService.Payment> myPayments(Authentication auth) {
        return payments.list(auth.getName());
    }

    @GetMapping("/api/payments/all")
    @PreAuthorize("hasAuthority('ADMIN')")
    public List<PaymentService.Payment> allPayments() {
        return payments.list(null);
    }

    @GetMapping("/api/payments/order/{orderId}")
    public PaymentService.Payment byOrder(@PathVariable int orderId, Authentication auth) {
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> "ADMIN".equals(a.getAuthority()));
        return payments.findByOrderId(orderId, auth.getName(), isAdmin);
    }

    @PostMapping("/api/payments/webhook")
    public PaymentService.Payment webhook(
            @RequestBody @Valid PaymentService.PaymentWebhook body,
            @RequestHeader(value = "X-Payment-Signature", required = false) String signature,
            @RequestHeader(value = "X-Payment-Timestamp", required = false) String timestamp) {
        return payments.handleWebhook(body, signature, timestamp);
    }

    @PostMapping("/api/payments/{orderId}/sandbox-pay")
    public PaymentService.Payment sandboxPay(@PathVariable int orderId, Authentication auth) {
        if (!sandboxEnabled) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sandbox payment is disabled");
        }
        return payments.sandboxPay(auth.getName(), orderId);
    }

    @PostMapping("/internal/payments")
    public PaymentService.Payment createIntent(@RequestHeader("X-Internal-Key") String key,
                                               @RequestBody @Valid PaymentService.CreatePaymentRequest body) {
        authorize(key);
        return payments.createIntent(body);
    }

    @PostMapping("/internal/payments/{orderId}/mark-cod-paid")
    public PaymentService.Payment markCodPaid(@RequestHeader("X-Internal-Key") String key,
                                              @PathVariable int orderId) {
        authorize(key);
        return payments.markCodPaid(orderId);
    }

    @PostMapping("/internal/payments/{orderId}/mark-paid")
    public PaymentService.Payment markPaid(@RequestHeader("X-Internal-Key") String key,
                                           @PathVariable int orderId,
                                           @RequestParam String ref) {
        authorize(key);
        return payments.markPaid(orderId, ref);
    }

    @PostMapping("/internal/payments/{orderId}/refund")
    public void refund(@RequestHeader("X-Internal-Key") String key, @PathVariable int orderId) {
        authorize(key);
        payments.refundOrCancel(orderId);
    }

    private void authorize(String key) {
        if (internalKey.length == 0 || !MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
