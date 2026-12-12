package com.ecommerce.orderservice.controller;

import com.ecommerce.orderservice.service.CheckoutService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/internal/orders")
public class InternalOrderController {
    private final CheckoutService checkout;
    private final byte[] internalKey;

    public InternalOrderController(CheckoutService checkout,
                                   @Value("${duot.store.stock.key:}") String internalKey) {
        this.checkout = checkout;
        this.internalKey = internalKey.getBytes(StandardCharsets.UTF_8);
    }

    public record PaymentCallback(String paymentRef, boolean succeeded, String actor) {}

    @GetMapping("/{orderId}/verify-item")
    public CheckoutService.VerifiedOrderItem verifyItem(
            @RequestHeader("X-Internal-Key") String key,
            @PathVariable int orderId,
            @RequestParam String owner,
            @RequestParam int productId) {
        authorize(key);
        return checkout.verifyOrderItem(owner, orderId, productId);
    }

    @PostMapping("/{orderId}/payment-callback")
    public CheckoutService.Order paymentCallback(
            @RequestHeader("X-Internal-Key") String key,
            @PathVariable int orderId,
            @RequestBody PaymentCallback callback) {
        authorize(key);
        return checkout.applyPaymentOutcome(orderId, callback.paymentRef(), callback.succeeded(),
                callback.actor() == null ? "payment-service" : callback.actor());
    }

    private void authorize(String key) {
        if (internalKey.length == 0 || !MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
