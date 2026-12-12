package com.ecommerce.productservice.helper;

import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.dto.CategoryDto;

public interface CategoryMappingHelper {

    static CategoryDto map(final Category category) {
        Category parent = category.getParentCategory();
        return CategoryDto.builder()
                .categoryId(category.getCategoryId())
                .categoryTitle(category.getCategoryTitle())
                .imageUrl(category.getImageUrl())
                .parentCategoryDto(parent == null ? null :
                        CategoryDto.builder()
                                .categoryId(parent.getCategoryId())
                                .categoryTitle(parent.getCategoryTitle())
                                .imageUrl(parent.getImageUrl())
                                .build()
                )
                .build();
    }

    static Category map(CategoryDto categoryDto) {
        return Category.builder()
                .categoryId(categoryDto.getCategoryId())
                .categoryTitle(categoryDto.getCategoryTitle())
                .imageUrl(categoryDto.getImageUrl())
                .build();
    }
}
