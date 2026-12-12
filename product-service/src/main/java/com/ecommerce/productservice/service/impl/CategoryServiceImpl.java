package com.ecommerce.productservice.service.impl;

import com.ecommerce.productservice.dto.CategoryDto;
import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.exception.wrapper.CategoryNotFoundException;
import com.ecommerce.productservice.helper.CategoryMappingHelper;
import com.ecommerce.productservice.repository.CategoryRepository;
import com.ecommerce.productservice.service.CategoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RequiredArgsConstructor
@Service
public class CategoryServiceImpl implements CategoryService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("categoryId", "categoryTitle");

    private final CategoryRepository categoryRepository;

    @Override
    @Transactional(readOnly = true)
    public List<CategoryDto> findAll() {
        return categoryRepository.findAll()
                .stream()
                .map(CategoryMappingHelper::map)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<CategoryDto> findAllCategory(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid page or size");
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by("categoryId"));
        return categoryRepository.findAll(pageable).map(CategoryMappingHelper::map);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoryDto> getAllCategories(Integer pageNo, Integer pageSize, String sortBy) {
        int page = pageNo == null ? 0 : pageNo;
        int size = pageSize == null ? 10 : pageSize;
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid pageNo or pageSize");
        }
        String safeSort = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "categoryId";
        Pageable paging = PageRequest.of(page, size, Sort.by(safeSort));
        return categoryRepository.findAll(paging).getContent()
                .stream()
                .map(CategoryMappingHelper::map)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryDto findById(Integer categoryId) {
        return categoryRepository.findWithParentByCategoryId(categoryId)
                .map(CategoryMappingHelper::map)
                .orElseThrow(() -> new CategoryNotFoundException(String.format("Category with id[%d] not found", categoryId)));
    }

    @Override
    @Transactional
    public CategoryDto save(CategoryDto categoryDto) {
        Category category = CategoryMappingHelper.map(categoryDto);
        category.setCategoryId(null);
        category.setParentCategory(resolveParent(categoryDto, null));
        return CategoryMappingHelper.map(categoryRepository.save(category));
    }

    @Override
    @Transactional
    public CategoryDto update(CategoryDto categoryDto) {
        if (categoryDto.getCategoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId is required");
        }
        return update(categoryDto.getCategoryId(), categoryDto);
    }

    @Override
    @Transactional
    public CategoryDto update(Integer categoryId, CategoryDto categoryDto) {
        Category existingCategory = categoryRepository.findWithParentByCategoryId(categoryId)
                .orElseThrow(() -> new CategoryNotFoundException("Category not found with id: " + categoryId));
        existingCategory.setCategoryTitle(categoryDto.getCategoryTitle());
        existingCategory.setImageUrl(categoryDto.getImageUrl());
        existingCategory.setParentCategory(resolveParent(categoryDto, categoryId));
        return CategoryMappingHelper.map(categoryRepository.save(existingCategory));
    }

    @Override
    @Transactional
    public void deleteById(Integer categoryId) {
        Category existing = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new CategoryNotFoundException("Category not found with id: " + categoryId));
        categoryRepository.delete(existing);
    }

    private Category resolveParent(CategoryDto dto, Integer selfId) {
        if (dto.getParentCategoryDto() == null || dto.getParentCategoryDto().getCategoryId() == null) {
            return null;
        }
        Integer parentId = dto.getParentCategoryDto().getCategoryId();
        if (parentId <= 0 || parentId.equals(selfId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid parentCategoryId");
        }
        return categoryRepository.findById(parentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent category does not exist"));
    }
}
