package com.ecommerce.warrantyservice.controller;

import com.ecommerce.warrantyservice.service.WarrantyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/warranties")
public class WarrantyController {
    private final WarrantyService warranties;

    public WarrantyController(WarrantyService warranties) {
        this.warranties = warranties;
    }

    public record Create(@NotNull @Positive Integer orderId,
                         @NotNull @Positive Integer productId,
                         @NotBlank @Size(max = 600) String issue,
                         @Size(max = 100) String serialNumber) {}

    public record Update(@NotBlank @Pattern(regexp = "SUBMITTED|RECEIVED|RESOLVED|REJECTED") String status,
                         @Size(max = 600) String note) {}

    @GetMapping
    public List<WarrantyService.Claim> mine(Authentication auth,
                                            @RequestParam(required = false) List<Integer> orderIds) {
        return orderIds == null ? warranties.list(auth.getName()) : warranties.forOrders(auth.getName(), orderIds);
    }

    @GetMapping("/all")
    @PreAuthorize("hasAuthority('ADMIN')")
    public List<WarrantyService.Claim> all() {
        return warranties.list(null);
    }

    @GetMapping("/all/paging")
    @PreAuthorize("hasAuthority('ADMIN')")
    public WarrantyService.ClaimsPage allPaging(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return warranties.adminPage(page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WarrantyService.Claim create(Authentication auth, @RequestBody @Valid Create request) {
        return warranties.create(auth.getName(), request.orderId(), request.productId(),
                request.issue().trim(), request.serialNumber() == null ? null : request.serialNumber().trim());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAuthority('ADMIN')")
    public WarrantyService.Claim update(@PathVariable int id, @RequestBody @Valid Update request) {
        String note = request.note() == null || request.note().isBlank() ? null : request.note().trim();
        return warranties.update(id, request.status(), note);
    }
}
