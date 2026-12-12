package com.ecommerce.inventoryservice.controller;

import com.ecommerce.inventoryservice.service.InventoryService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.UUID;

@RestController
public class InventoryController {
    private final InventoryService inventory;
    private final byte[] stockKey;

    public InventoryController(InventoryService inventory,
                               @Value("${duot.store.stock.key:}") String stockKey) {
        this.inventory = inventory;
        this.stockKey = stockKey.getBytes(StandardCharsets.UTF_8);
    }

    public record StockUpdate(@NotNull @Min(0) Integer quantity) {}

    @GetMapping("/api/inventory")
    public List<InventoryService.StockItem> listAll() {
        return inventory.listAll();
    }

    @GetMapping("/api/inventory/{productId}")
    public InventoryService.StockItem get(@PathVariable int productId) {
        return inventory.getByProductId(productId);
    }

    @PatchMapping("/api/inventory/{productId}")
    @PreAuthorize("hasAuthority('ADMIN')")
    public InventoryService.StockItem updateStock(@PathVariable int productId,
                                                  @RequestBody @Valid StockUpdate body) {
        return inventory.upsertStock(productId, body.quantity(), true);
    }

    @PutMapping("/internal/stock/{id}")
    public List<InventoryService.Line> reserve(@PathVariable UUID id,
                                               @RequestHeader("X-Stock-Key") String key,
                                               @RequestBody @Valid InventoryService.Reservation request) {
        authorize(key);
        return inventory.reserve(id, request.items());
    }

    @DeleteMapping("/internal/stock/{id}")
    public void release(@PathVariable UUID id, @RequestHeader("X-Stock-Key") String key) {
        authorize(key);
        inventory.release(id);
    }

    @PutMapping("/internal/stock/items/{productId}")
    public InventoryService.StockItem syncFromCatalog(@PathVariable int productId,
                                                      @RequestHeader("X-Stock-Key") String key,
                                                      @RequestBody @Valid StockUpdate body) {
        authorize(key);
        return inventory.upsertStock(productId, body.quantity(), false);
    }

    private void authorize(String key) {
        if (stockKey.length == 0 || !MessageDigest.isEqual(stockKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
