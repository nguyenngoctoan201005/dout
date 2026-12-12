package com.ecommerce.productservice.service.impl;

import com.ecommerce.productservice.dto.CategoryDto;
import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.exception.wrapper.CategoryNotFoundException;
import com.ecommerce.productservice.repository.CategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceImplTest {

    @Mock
    private CategoryRepository categoryRepository;

    private CategoryServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new CategoryServiceImpl(categoryRepository);
    }

    @Test
    void saveTopLevelCategoryLeavesParentNull() {
        when(categoryRepository.save(any(Category.class))).thenAnswer(inv -> {
            Category c = inv.getArgument(0);
            c.setCategoryId(10);
            return c;
        });

        CategoryDto result = service.save(CategoryDto.builder().categoryTitle("Gaming").build());

        assertThat(result.getCategoryId()).isEqualTo(10);
        assertThat(result.getParentCategoryDto()).isNull();
        verify(categoryRepository).save(argThat(c -> c.getParentCategory() == null));
    }

    @Test
    void updateRejectsSelfParentReference() {
        Category existing = Category.builder().categoryId(3).categoryTitle("Office").build();
        when(categoryRepository.findWithParentByCategoryId(3)).thenReturn(Optional.of(existing));

        CategoryDto dto = CategoryDto.builder()
                .categoryTitle("Office")
                .parentCategoryDto(CategoryDto.builder().categoryId(3).build())
                .build();

        assertThatThrownBy(() -> service.update(3, dto))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void deleteMissingCategoryThrowsNotFound() {
        when(categoryRepository.findById(99)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteById(99))
                .isInstanceOf(CategoryNotFoundException.class);
    }
}
