package com.ecommerce.productservice.service;

import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class ReviewService {

    private final JdbcTemplate jdbc;

    public ReviewService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Review(int id, int productId, String authorName, int rating, String comment, OffsetDateTime createdAt) {}
    public record ReviewPage(List<Review> content, long totalElements, int totalPages) {}
    public record CreateReviewRequest(
            @NotNull @Min(1) @Max(5) Integer rating,
            @NotBlank @Size(min = 3, max = 1000) String comment) {}

    private static final RowMapper<Review> MAPPER = (rs, n) -> new Review(
            rs.getInt("id"),
            rs.getInt("product_id"),
            rs.getString("author_name"),
            rs.getInt("rating"),
            rs.getString("comment"),
            rs.getObject("created_at", OffsetDateTime.class)
    );

    public ReviewPage list(int productId, int page, int size) {
        int limit = Math.clamp(size, 1, 50);
        long offset = (long) Math.max(0, page) * limit;
        Long count = jdbc.queryForObject("select count(*) from product_reviews where product_id = ?", Long.class, productId);
        long total = count == null ? 0L : count;
        List<Review> rows = jdbc.query("""
                select id, product_id, author_name, rating, comment, created_at
                from product_reviews
                where product_id = ?
                order by created_at desc, id desc
                limit ? offset ?
                """, MAPPER, productId, limit, offset);
        return new ReviewPage(rows, total, (int) Math.ceilDiv(total, limit));
    }

    @Transactional
    public Review upsert(int productId, String owner, String authorName, int rating, String comment) {
        Integer exists = jdbc.queryForObject(
                "select count(*) from products where product_id = ? and coalesce(active, true) = true",
                Integer.class, productId);
        if (exists == null || exists == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found");
        }
        String safeAuthor = (authorName == null || authorName.isBlank()) ? "Customer" : authorName.trim();
        Integer reviewId = jdbc.queryForObject("""
                insert into product_reviews (product_id, owner, author_name, rating, comment)
                values (?, ?, ?, ?, ?)
                on conflict (product_id, owner)
                do update set rating = excluded.rating, comment = excluded.comment, author_name = excluded.author_name, created_at = now()
                returning id
                """, Integer.class, productId, owner, safeAuthor, rating, comment.trim());

        recalculateProductRating(productId);
        return jdbc.queryForObject(
                "select id, product_id, author_name, rating, comment, created_at from product_reviews where id = ?",
                MAPPER, reviewId);
    }

    @Transactional
    public void delete(int productId, int reviewId, String caller, boolean isAdmin) {
        int deleted = isAdmin
                ? jdbc.update("delete from product_reviews where id = ? and product_id = ?", reviewId, productId)
                : jdbc.update("delete from product_reviews where id = ? and product_id = ? and owner = ?", reviewId, productId, caller);
        if (deleted == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found");
        }
        recalculateProductRating(productId);
    }

    private void recalculateProductRating(int productId) {
        jdbc.update("""
                update products
                set average_rating = coalesce((select round(avg(rating)::numeric, 2) from product_reviews where product_id = ?), 0),
                    review_count = (select count(*) from product_reviews where product_id = ?)
                where product_id = ?
                """, productId, productId, productId);
    }
}
