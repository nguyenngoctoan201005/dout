package com.ecommerce.productservice.controller;

import com.ecommerce.productservice.service.ProductService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

@ExtendWith(MockitoExtension.class)
class ProductAndStockControllerTest {

    @Mock
    private ProductService productService;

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
}
