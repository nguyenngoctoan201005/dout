package com.ecommerce.productservice.service.impl;

import com.ecommerce.productservice.dto.CategoryDto;
import com.ecommerce.productservice.dto.ProductDto;
import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.entity.Product;
import com.ecommerce.productservice.exception.wrapper.ProductNotFoundException;
import com.ecommerce.productservice.repository.CategoryRepository;
import com.ecommerce.productservice.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceImplTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CategoryRepository categoryRepository;

    private ProductServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new ProductServiceImpl(productRepository, categoryRepository);
    }

    @Test
    void saveSetsActiveTrueAndClearsProductId() {
        Category cat = Category.builder().categoryId(1).categoryTitle("Laptop").build();
        when(categoryRepository.findById(1)).thenReturn(Optional.of(cat));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            assertThat(p.getProductId()).isNull();
            assertThat(p.getActive()).isTrue();
            p.setProductId(42);
            return p;
        });

        ProductDto input = ProductDto.builder()
                .productId(999)
                .productTitle("ThinkPad E14")
                .priceUnit(BigDecimal.valueOf(20_000_000))
                .quantity(5)
                .categoryDto(CategoryDto.builder().categoryId(1).build())
                .build();

        ProductDto saved = service.save(input);

        assertThat(saved.getProductId()).isEqualTo(42);
        assertThat(saved.getVersion()).isEqualTo(0L);
        verify(productRepository).save(any(Product.class));
    }

    @Test
    void updateRejectsStaleOptimisticVersion() {
        Product existing = Product.builder()
                .productId(1).productTitle("Old").quantity(5).active(true).version(3L).build();
        when(productRepository.findLocked(1)).thenReturn(Optional.of(existing));

        ProductDto stale = ProductDto.builder()
                .productTitle("New").priceUnit(BigDecimal.TEN).quantity(10).version(2L).build();

        assertThatThrownBy(() -> service.update(1, stale))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void adjustStockAppliesDeltaAndPreventsNegativeStock() {
        Product existing = Product.builder().productId(1).productTitle("Laptop").quantity(4).active(true).version(1L).build();
        when(productRepository.findLocked(1)).thenReturn(Optional.of(existing));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductDto increased = service.adjustStock(1, 3);
        assertThat(increased.getQuantity()).isEqualTo(7);

        assertThatThrownBy(() -> service.adjustStock(1, -10))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void findByIdThrowsNotFoundForSoftDeletedProduct() {
        Product inactive = Product.builder().productId(5).active(false).build();
        when(productRepository.findWithCategoryByProductId(5)).thenReturn(Optional.of(inactive));

        assertThatThrownBy(() -> service.findById(5))
                .isInstanceOf(ProductNotFoundException.class);
    }
}
