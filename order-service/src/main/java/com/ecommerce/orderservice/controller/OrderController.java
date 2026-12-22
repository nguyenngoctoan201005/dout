package com.ecommerce.orderservice.controller;

import com.ecommerce.orderservice.service.CheckoutService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final CheckoutService checkout;
    private final boolean sandboxEnabled;

    public OrderController(CheckoutService checkout,
                           @Value("${duot.store.payment.sandbox.enabled:false}") boolean sandboxEnabled) {
        this.checkout = checkout;
        this.sandboxEnabled = sandboxEnabled;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('USER')")
    public CheckoutService.Order create(@AuthenticationPrincipal Jwt jwt,
                                        @RequestHeader("Idempotency-Key") UUID requestId,
                                        @RequestBody @Valid CheckoutService.Request request) {
        return checkout.place(jwt.getSubject(), requestId, request);
    }

    @GetMapping
    @PreAuthorize("hasAuthority('USER') or hasAuthority('ADMIN')")
    public CheckoutService.OrderPage list(@AuthenticationPrincipal Jwt jwt,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "10") int size) {
        return checkout.list(jwt.getSubject(), page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('USER') or hasAuthority('ADMIN')")
    public CheckoutService.OrderDetail detail(@PathVariable int id,
                                              @AuthenticationPrincipal Jwt jwt,
                                              Authentication authentication) {
        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ADMIN".equals(a.getAuthority()) || "ROLE_ADMIN".equals(a.getAuthority()));
        return checkout.getDetail(id, jwt.getSubject(), isAdmin);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('USER')")
    public CheckoutService.Order cancelOwn(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        return checkout.cancelByCustomer(jwt.getSubject(), id);
    }

    @PostMapping("/{id}/pay")
    @PreAuthorize("hasAuthority('USER')")
    public CheckoutService.Order sandboxPay(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        if (!sandboxEnabled) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sandbox payment is disabled");
        }
        return checkout.confirmSandboxPayment(jwt.getSubject(), id);
    }

    @GetMapping("/all")
    @PreAuthorize("hasAuthority('ADMIN')")
    public CheckoutService.OrderPage adminList(@RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "10") int size,
                                               @RequestParam(required = false) String search) {
        return checkout.list(null, page, size, search);
    }

    @GetMapping("/stats")
    @PreAuthorize("hasAuthority('ADMIN')")
    public CheckoutService.OrderStats adminStats() {
        return checkout.stats();
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('ADMIN')")
    public CheckoutService.Order updateStatus(@PathVariable int id,
                                              @AuthenticationPrincipal Jwt jwt,
                                              @Valid @RequestBody CheckoutService.StatusChange change) {
        String actor = jwt != null ? jwt.getSubject() : "admin";
        return checkout.updateStatus(id, change.status(), change.trackingNumber(), actor);
    }
}
