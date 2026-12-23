package com.ecommerce.productservice.repository;

import com.ecommerce.productservice.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ProductImageRepository extends JpaRepository<ProductImage, Integer> {
    List<ProductImage> findByProductIdOrderBySortOrderAscIdAsc(Integer productId);
    List<ProductImage> findByProductIdInOrderByProductIdAscSortOrderAscIdAsc(Collection<Integer> productIds);
    void deleteByProductId(Integer productId);
}
