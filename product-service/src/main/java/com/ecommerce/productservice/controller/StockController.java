package com.ecommerce.productservice.controller;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/internal/stock")
public class StockController {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(StockController.class);
    private final JdbcTemplate jdbc;
    private final byte[] stockKey;

    public StockController(JdbcTemplate jdbc, @Value("${duot.store.stock.key:}") String stockKey) {
        this.jdbc = jdbc;
        this.stockKey = stockKey.getBytes(StandardCharsets.UTF_8);
    }

    public record Item(@NotNull @Positive Integer productId, @NotNull @Positive Integer quantity) {}
    public record Reservation(@NotEmpty @Size(max = 50) List<@NotNull @Valid Item> items) {}
    public record Line(int productId, int quantity, String productTitle, BigDecimal unitPrice) {}

    @PutMapping("/{id}")
    @Transactional
    public List<Line> reserve(@PathVariable UUID id, @RequestHeader("X-Stock-Key") String key,
                              @RequestBody @Valid Reservation request) {
        authorize(key);
        lockReservation(id);
        List<Line> existing = jdbc.query("""
                select product_id, quantity, product_title, unit_price
                from stock_reservation_lines where reservation_id = ? and released = false
                order by product_id
                """, (rs, row) -> new Line(rs.getInt(1), rs.getInt(2), rs.getString(3), rs.getBigDecimal(4)), id);
        if (!existing.isEmpty()) {
            return existing;
        }
        Integer alreadyReleased = jdbc.queryForObject(
                "select count(*) from stock_reservation_lines where reservation_id = ? and released = true",
                Integer.class, id);
        if (alreadyReleased != null && alreadyReleased > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Reservation already released");
        }
        var items = request.items().stream().sorted(java.util.Comparator.comparing(Item::productId)).toList();
        if (items.stream().map(Item::productId).distinct().count() != items.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate products");
        }
        List<Line> lines = new ArrayList<>();
        for (Item item : items) {
            var line = jdbc.query("""
                    update products set quantity = quantity - ?, version = version + 1
                    where product_id = ? and quantity >= ? and price_unit >= 0 and coalesce(active, true)
                    returning product_title, price_unit
                    """, (rs, row) -> new Line(item.productId(), item.quantity(), rs.getString(1), rs.getBigDecimal(2)),
                    item.quantity(), item.productId(), item.quantity());
            if (line.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Product unavailable: " + item.productId());
            }
            Line snapshot = line.getFirst();
            jdbc.update("""
                    insert into stock_reservation_lines
                    (reservation_id, product_id, quantity, product_title, unit_price)
                    values (?, ?, ?, ?, ?)
                    """, id, snapshot.productId(), snapshot.quantity(), snapshot.productTitle(), snapshot.unitPrice());
            lines.add(snapshot);
        }
        log.info("Stock reserved reservationId={} productLines={}", id, lines.size());
        return lines;
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void release(@PathVariable UUID id, @RequestHeader("X-Stock-Key") String key) {
        authorize(key);
        lockReservation(id);
        var lines = jdbc.query("""
                select product_id, quantity from stock_reservation_lines
                where reservation_id = ? and released = false order by product_id
                """, (rs, row) -> new Item(rs.getInt(1), rs.getInt(2)), id);
        for (Item line : lines) {
            jdbc.update("update products set quantity = quantity + ?, version = version + 1 where product_id = ?", line.quantity(), line.productId());
        }
        jdbc.update("update stock_reservation_lines set released = true where reservation_id = ?", id);
        log.info("Stock released reservationId={} productLines={}", id, lines.size());
    }

    private void lockReservation(UUID id) {
        jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))", rs -> null, id.toString());
    }

    private void authorize(String key) {
        if (stockKey.length == 0 || !MessageDigest.isEqual(stockKey, key.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }
}
