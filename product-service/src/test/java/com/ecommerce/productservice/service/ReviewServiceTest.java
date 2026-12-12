package com.ecommerce.productservice.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    @Mock
    private JdbcTemplate jdbc;

    private ReviewService service;

    @BeforeEach
    void setUp() {
        service = new ReviewService(jdbc);
    }

    @Test
    @SuppressWarnings("unchecked")
    void upsertCreatesReviewAndRecalculatesAverageRating() {
        when(jdbc.queryForObject(contains("from products"), eq(Integer.class), eq(10))).thenReturn(1);
        when(jdbc.queryForObject(contains("insert into product_reviews"), eq(Integer.class),
                eq(10), eq("user-1"), eq("Alice"), eq(5), eq("Great laptop!"))).thenReturn(99);
        var expected = new ReviewService.Review(99, 10, "Alice", 5, "Great laptop!", OffsetDateTime.now());
        when(jdbc.queryForObject(contains("from product_reviews where id = ?"), any(RowMapper.class), eq(99)))
                .thenReturn(expected);

        ReviewService.Review result = service.upsert(10, "user-1", "Alice", 5, "Great laptop!");

        assertThat(result.id()).isEqualTo(99);
        assertThat(result.rating()).isEqualTo(5);
        verify(jdbc).update(contains("set average_rating ="), eq(10), eq(10), eq(10));
    }

    @Test
    void upsertThrowsNotFoundForInactiveOrMissingProduct() {
        when(jdbc.queryForObject(contains("from products"), eq(Integer.class), eq(999))).thenReturn(0);

        assertThatThrownBy(() -> service.upsert(999, "user-1", "Alice", 4, "Nice"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void suggestReturnsEmptyListForShortQueries() {
        var catalogQuery = new ProductCatalogQueryService(jdbc);
        assertThat(catalogQuery.suggest("a")).isEmpty();
        assertThat(catalogQuery.suggest("  ")).isEmpty();
        verifyNoInteractions(jdbc);
    }
}
