package com.ecommerce.productservice.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/internal/products")
public class InternalProductController {
    private final JdbcTemplate jdbc;
    private final byte[] stockKey;

    public InternalProductController(JdbcTemplate jdbc, @Value("${duot.store.stock.key:}") String stockKey) {
        this.jdbc = jdbc;
        this.stockKey = stockKey.getBytes(StandardCharsets.UTF_8);
    }

    public record ProductSnapshot(int productId, String productTitle, BigDecimal priceUnit, int quantity, boolean active) {}
    public record StockSyncEntry(int productId, int quantity) {}

    @GetMapping("/batch")
    public List<ProductSnapshot> batch(@RequestHeader("X-Stock-Key") String key,
                                       @RequestParam("ids") String idsParam) {
        authorize(key);
        Integer[] ids = Arrays.stream(idsParam.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(Integer::valueOf)
                .toArray(Integer[]::new);
        if (ids.length == 0) {
            return List.of();
        }
        return jdbc.query("""
                select product_id, product_title, price_unit, coalesce(quantity, 0) as quantity, coalesce(active, true) as active
                from products
                where product_id = any (?)
                """, ps -> ps.setArray(1, ps.getConnection().createArrayOf("integer", ids)),
                (rs, n) -> new ProductSnapshot(
                        rs.getInt("product_id"),
                        rs.getString("product_title"),
                        rs.getBigDecimal("price_unit"),
                        rs.getInt("quantity"),
                        rs.getBoolean("active")));
    }

    @PutMapping("/stock-sync")
    @Transactional
    public void syncStockProjection(@RequestHeader("X-Stock-Key") String key,
                                    @RequestBody List<StockSyncEntry> entries) {
        authorize(key);
        for (StockSyncEntry entry : entries) {
            jdbc.update("""
                    update products set quantity = ?, version = version + 1
                    where product_id = ?
                    """, Math.max(0, entry.quantity()), entry.productId());
        }
    }

    private void authorize(String key) {
        if (stockKey.length == 0 || !MessageDigest.isEqual(stockKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
