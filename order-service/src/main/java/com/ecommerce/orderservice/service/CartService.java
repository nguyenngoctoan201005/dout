package com.ecommerce.orderservice.service;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class CartService {

    private static final int MAX_ITEM_QTY = 99;
    private final JdbcTemplate jdbc;

    public CartService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record CartItem(int productId, int quantity, OffsetDateTime updatedAt) {}
    public record UpsertItem(@NotNull @Positive Integer productId, @NotNull @Positive @Max(99) Integer quantity) {}
    public record MergeRequest(@NotNull @Size(max = 50) List<@NotNull @Valid UpsertItem> items) {}

    public List<CartItem> list(String owner) {
        return jdbc.query("""
                select product_id, quantity, updated_at
                from user_cart_items
                where owner = ?
                order by updated_at desc
                """, (rs, n) -> new CartItem(
                rs.getInt("product_id"),
                rs.getInt("quantity"),
                rs.getObject("updated_at", OffsetDateTime.class)), owner);
    }

    @Transactional
    public List<CartItem> upsert(String owner, int productId, int quantity) {
        int clamped = Math.clamp(quantity, 1, MAX_ITEM_QTY);
        jdbc.update("""
                insert into user_cart_items (owner, product_id, quantity, updated_at)
                values (?, ?, ?, now())
                on conflict (owner, product_id)
                do update set quantity = excluded.quantity, updated_at = now()
                """, owner, productId, clamped);
        return list(owner);
    }

    @Transactional
    public List<CartItem> merge(String owner, List<UpsertItem> items) {
        for (UpsertItem item : items) {
            jdbc.update("""
                    insert into user_cart_items (owner, product_id, quantity, updated_at)
                    values (?, ?, ?, now())
                    on conflict (owner, product_id)
                    do update set quantity = least(?, user_cart_items.quantity + excluded.quantity), updated_at = now()
                    """, owner, item.productId(), item.quantity(), MAX_ITEM_QTY);
        }
        return list(owner);
    }

    @Transactional
    public void remove(String owner, int productId) {
        jdbc.update("delete from user_cart_items where owner = ? and product_id = ?", owner, productId);
    }

    @Transactional
    public void clear(String owner) {
        jdbc.update("delete from user_cart_items where owner = ?", owner);
    }
}
