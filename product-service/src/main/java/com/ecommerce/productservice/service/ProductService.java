package com.ecommerce.productservice.service;

import java.math.BigDecimal;
import java.util.List;

import com.ecommerce.productservice.dto.ProductDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ProductService {
    List<ProductDto> findAll(Integer categoryId, String search, String brand, Integer ramGb, BigDecimal minPrice, BigDecimal maxPrice, String gpuType);

    Page<ProductDto> page(Integer categoryId, String search, String brand,
                          Integer ramGb, BigDecimal minPrice, BigDecimal maxPrice, String gpuType,
                          Pageable pageable);

    ProductDto findById(final Integer productId);

    ProductDto save(final ProductDto productDto);

    ProductDto update(final ProductDto productDto);

    ProductDto update(final Integer productId, final ProductDto productDto);

    ProductDto adjustStock(final Integer productId, final int delta);

    void deleteById(final Integer productId);
}
