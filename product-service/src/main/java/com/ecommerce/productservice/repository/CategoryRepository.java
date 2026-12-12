package com.ecommerce.productservice.repository;

import com.ecommerce.productservice.entity.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CategoryRepository extends JpaRepository<Category, Integer> {

    @Override
    @NonNull
    @EntityGraph(attributePaths = {"parentCategory"})
    List<Category> findAll();

    @Override
    @NonNull
    @EntityGraph(attributePaths = {"parentCategory"})
    Page<Category> findAll(@NonNull Pageable pageable);

    @EntityGraph(attributePaths = {"parentCategory"})
    Optional<Category> findWithParentByCategoryId(Integer categoryId);
}
