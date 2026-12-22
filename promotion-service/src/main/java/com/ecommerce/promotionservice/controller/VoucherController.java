package com.ecommerce.promotionservice.controller;

import com.ecommerce.promotionservice.service.VoucherService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@RestController
public class VoucherController {
    private final VoucherService vouchers;
    private final byte[] internalKey;

    public VoucherController(VoucherService vouchers,
                             @Value("${duot.store.stock.key:}") String internalKey) {
        this.vouchers = vouchers;
        this.internalKey = internalKey.getBytes(StandardCharsets.UTF_8);
    }

    @GetMapping("/api/vouchers/validate")
    public VoucherService.ValidationResult validate(
            @RequestParam String code,
            @RequestParam(defaultValue = "0") BigDecimal subtotal) {
        return vouchers.validate(code, subtotal);
    }

    @GetMapping("/api/vouchers")
    @PreAuthorize("hasAuthority('ADMIN')")
    public List<VoucherService.Voucher> listAll() {
        return vouchers.listAll();
    }

    @PostMapping("/api/vouchers")
    @PreAuthorize("hasAuthority('ADMIN')")
    public VoucherService.Voucher create(@RequestBody @Valid VoucherService.CreateVoucherRequest request) {
        return vouchers.create(request);
    }

    @PatchMapping("/api/vouchers/{code}/toggle")
    @PreAuthorize("hasAuthority('ADMIN')")
    public VoucherService.Voucher toggle(@PathVariable String code) {
        return vouchers.toggle(code);
    }

    @PostMapping("/internal/vouchers/redeem")
    public VoucherService.RedeemResponse redeem(@RequestHeader("X-Internal-Key") String key,
                                                @RequestBody @Valid VoucherService.RedeemRequest request) {
        authorize(key);
        return vouchers.redeem(request.code(), request.subtotal(), request.orderId());
    }

    @PostMapping("/internal/vouchers/release/{code}")
    public void release(@RequestHeader("X-Internal-Key") String key,
                        @PathVariable String code,
                        @RequestParam(required = false) Integer orderId) {
        authorize(key);
        vouchers.release(code, orderId);
    }

    private void authorize(String key) {
        if (internalKey.length == 0 || !MessageDigest.isEqual(internalKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
