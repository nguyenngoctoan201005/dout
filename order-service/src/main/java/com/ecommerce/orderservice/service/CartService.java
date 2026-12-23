package com.ecommerce.orderservice.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class CartService {

    private static final int MAX_ITEM_QTY = 99;
    private final JdbcTemplate jdbc;

    public CartService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record CartItem(int productId, int quantity, String color, OffsetDateTime updatedAt) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UpsertItem(
            @NotNull @Positive Integer productId,
            @NotNull @Positive @Max(99) Integer quantity,
            @Size(max = 64) String color
    ) {
        public UpsertItem(Integer productId, Integer quantity) {
            this(productId, quantity, null);
        }
    }

    public record MergeRequest(@NotNull @Size(max = 50) List<@NotNull @Valid UpsertItem> items) {}

    public List<CartItem> list(String owner) {
        return jdbc.query("""
                select product_id, quantity, color, updated_at
                from user_cart_items
                where owner = ?
                order by updated_at desc
                """, (rs, n) -> new CartItem(
                rs.getInt("product_id"),
                rs.getInt("quantity"),
                rs.getString("color"),
                rs.getObject("updated_at", OffsetDateTime.class)), owner);
    }

    @Transactional
    public List<CartItem> upsert(String owner, int productId, int quantity, String color) {
        int clamped = Math.clamp(quantity, 1, MAX_ITEM_QTY);
        String cleanColor = StringUtils.hasText(color) ? color.trim() : null;
        jdbc.update("""
                insert into user_cart_items (owner, product_id, quantity, color, updated_at)
                values (?, ?, ?, ?, now())
                on conflict (owner, product_id)
                do update set quantity = excluded.quantity,
                              color = coalesce(excluded.color, user_cart_items.color),
                              updated_at = now()
                """, owner, productId, clamped, cleanColor);
        return list(owner);
    }

    @Transactional
    public List<CartItem> merge(String owner, List<UpsertItem> items) {
        for (UpsertItem item : items) {
            String cleanColor = StringUtils.hasText(item.color()) ? item.color().trim() : null;
            jdbc.update("""
                    insert into user_cart_items (owner, product_id, quantity, color, updated_at)
                    values (?, ?, ?, ?, now())
                    on conflict (owner, product_id)
                    do update set quantity = least(?, user_cart_items.quantity + excluded.quantity),
                                  color = coalesce(excluded.color, user_cart_items.color),
                                  updated_at = now()
                    """, owner, item.productId(), item.quantity(), cleanColor, MAX_ITEM_QTY);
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
