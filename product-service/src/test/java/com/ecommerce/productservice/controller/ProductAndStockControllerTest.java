package com.ecommerce.productservice.controller;

import com.ecommerce.productservice.service.ProductService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductAndStockControllerTest {

    @Mock
    private ProductService productService;

    @Mock
    private JdbcTemplate jdbc;

    @Test
    void productControllerRejectsInvalidPriceRangeAndPageBounds() {
        ProductController controller = new ProductController(productService);

        assertThatThrownBy(() -> controller.page(null, null, null, null,
                BigDecimal.valueOf(20_000_000), BigDecimal.valueOf(10_000_000), null, 0, 12, "productId,desc"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> controller.page(null, null, null, null,
                null, null, null, 0, 101, "productId,desc"))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void stockControllerRejectsInvalidOrMissingConfiguredKey() {
        StockController controller = new StockController(jdbc, "secret-key");
        var req = new StockController.Reservation(List.of(new StockController.Item(1, 1)));

        assertThatThrownBy(() -> controller.reserve(UUID.randomUUID(), "wrong-key", req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);

        StockController closed = new StockController(jdbc, "");
        assertThatThrownBy(() -> closed.reserve(UUID.randomUUID(), "", req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @SuppressWarnings("unchecked")
    void stockControllerRejectsReplayOfAlreadyReleasedReservation() {
        StockController controller = new StockController(jdbc, "secret-key");
        UUID reservationId = UUID.randomUUID();

        when(jdbc.query(contains("pg_advisory_xact_lock"), any(ResultSetExtractor.class), anyString()))
                .thenReturn(null);
        when(jdbc.query(contains("released = false"), any(RowMapper.class), eq(reservationId)))
                .thenReturn(List.of());
        when(jdbc.queryForObject(contains("released = true"), eq(Integer.class), eq(reservationId)))
                .thenReturn(1);

        var req = new StockController.Reservation(List.of(new StockController.Item(1, 1)));
        assertThatThrownBy(() -> controller.reserve(reservationId, "secret-key", req))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }
}
