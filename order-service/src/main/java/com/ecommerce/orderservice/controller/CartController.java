package com.ecommerce.orderservice.controller;

import com.ecommerce.orderservice.service.CartService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cart")
@PreAuthorize("hasAuthority('USER') or hasAuthority('ADMIN')")
public class CartController {

    private final CartService cart;

    public CartController(CartService cart) {
        this.cart = cart;
    }

    @GetMapping
    public List<CartService.CartItem> list(@AuthenticationPrincipal Jwt jwt) {
        return cart.list(jwt.getSubject());
    }

    @PutMapping("/items")
    public List<CartService.CartItem> upsert(@AuthenticationPrincipal Jwt jwt,
                                             @Valid @RequestBody CartService.UpsertItem item) {
        return cart.upsert(jwt.getSubject(), item.productId(), item.quantity(), item.color());
    }

    @PostMapping("/merge")
    public List<CartService.CartItem> merge(@AuthenticationPrincipal Jwt jwt,
                                            @Valid @RequestBody CartService.MergeRequest request) {
        return cart.merge(jwt.getSubject(), request.items());
    }

    @DeleteMapping("/items/{productId}")
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable int productId) {
        cart.remove(jwt.getSubject(), productId);
    }

    @DeleteMapping
    public void clear(@AuthenticationPrincipal Jwt jwt) {
        cart.clear(jwt.getSubject());
    }
}
