package com.ecommerce.productservice.repository;

import java.math.BigDecimal;
import java.util.Optional;

import com.ecommerce.productservice.entity.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Integer> {

    @EntityGraph(attributePaths = {"category"})
    @Query("""
            select p from Product p where coalesce(p.active, true) = true
              and (:categoryId is null or p.category.categoryId = :categoryId)
              and (:search is null or lower(p.productTitle) like lower(concat('%', cast(:search as string), '%')))
              and (:brand is null or lower(p.brand) = lower(cast(:brand as string)))
              and (:gpuType is null or p.gpuType = :gpuType)
              and (:ramGb is null or p.ramGb = :ramGb)
              and (:minPrice is null or p.priceUnit >= :minPrice)
              and (:maxPrice is null or p.priceUnit <= :maxPrice)
            """)
    Page<Product> search(Integer categoryId, String search, String brand, Integer ramGb,
                         BigDecimal minPrice, BigDecimal maxPrice, String gpuType, Pageable pageable);

    @EntityGraph(attributePaths = {"category"})
    Optional<Product> findWithCategoryByProductId(Integer productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.productId = :id")
    Optional<Product> findLocked(Integer id);
}
