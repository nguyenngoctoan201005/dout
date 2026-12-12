package com.ecommerce.productservice.service.impl;

import java.math.BigDecimal;
import java.util.List;

import com.ecommerce.productservice.dto.ProductDto;
import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.entity.Product;
import com.ecommerce.productservice.exception.wrapper.ProductNotFoundException;
import com.ecommerce.productservice.helper.ProductMappingHelper;
import com.ecommerce.productservice.repository.CategoryRepository;
import com.ecommerce.productservice.repository.ProductRepository;
import com.ecommerce.productservice.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@RequiredArgsConstructor
@Service
public class ProductServiceImpl implements ProductService {

    private static final Logger log = LoggerFactory.getLogger(ProductServiceImpl.class);
    private static final int FIND_ALL_MAX_SIZE = 200;

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    @Override
    @Transactional(readOnly = true)
    public List<ProductDto> findAll(Integer categoryId, String search, String brand, Integer ramGb,
                                    BigDecimal minPrice, BigDecimal maxPrice, String gpuType) {
        log.debug("Fetch products (capped at {})", FIND_ALL_MAX_SIZE);
        return page(categoryId, search, brand, ramGb, minPrice, maxPrice, gpuType,
                PageRequest.of(0, FIND_ALL_MAX_SIZE, Sort.by(Sort.Direction.DESC, "productId"))).getContent();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductDto> page(Integer categoryId, String search, String brand, Integer ramGb,
                                 BigDecimal minPrice, BigDecimal maxPrice, String gpuType, Pageable pageable) {
        return productRepository.search(categoryId, search, brand, ramGb, minPrice, maxPrice, gpuType, pageable)
                .map(ProductMappingHelper::map);
    }

    @Override
    @Transactional(readOnly = true)
    public ProductDto findById(Integer productId) {
        log.debug("Fetch product by id={}", productId);
        return productRepository.findWithCategoryByProductId(productId)
                .filter(product -> !Boolean.FALSE.equals(product.getActive()))
                .map(ProductMappingHelper::map)
                .orElseThrow(() -> new ProductNotFoundException(String.format("Product with id[%d] not found", productId)));
    }

    @Override
    @Transactional
    public ProductDto save(ProductDto dto) {
        Product product = ProductMappingHelper.map(dto);
        product.setProductId(null);
        product.setActive(true);
        product.setVersion(0L);
        product.setAverageRating(BigDecimal.ZERO);
        product.setReviewCount(0);
        if (product.getWarrantyMonths() == null) {
            product.setWarrantyMonths(12);
        }
        product.setCategory(resolveCategory(dto));
        return ProductMappingHelper.map(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductDto update(ProductDto dto) {
        if (dto.getProductId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "productId is required");
        }
        return update(dto.getProductId(), dto);
    }

    @Override
    @Transactional
    public ProductDto update(Integer productId, ProductDto dto) {
        Product product = productRepository.findLocked(productId)
                .filter(p -> !Boolean.FALSE.equals(p.getActive()))
                .orElseThrow(() -> new ProductNotFoundException("Product not found with id: " + productId));

        if (dto.getVersion() != null && !dto.getVersion().equals(product.getVersion())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Product was updated concurrently. Please reload before saving.");
        }

        product.setProductTitle(dto.getProductTitle());
        product.setImageUrl(dto.getImageUrl());
        product.setSku(dto.getSku());
        product.setPriceUnit(dto.getPriceUnit());
        product.setOriginalPrice(dto.getOriginalPrice());
        if (dto.getWarrantyMonths() != null) {
            product.setWarrantyMonths(dto.getWarrantyMonths());
        }
        product.setSpecsJson(dto.getSpecsJson());
        product.setDescription(dto.getDescription());
        if (dto.getQuantity() != null) {
            product.setQuantity(dto.getQuantity());
        }
        product.setBrand(dto.getBrand());
        product.setCpu(dto.getCpu());
        product.setGpu(dto.getGpu());
        product.setGpuType(dto.getGpuType());
        product.setRamGb(dto.getRamGb());
        product.setSsdGb(dto.getSsdGb());
        product.setScreen(dto.getScreen());
        product.setCategory(resolveCategory(dto));
        return ProductMappingHelper.map(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductDto adjustStock(Integer productId, int delta) {
        Product product = productRepository.findLocked(productId)
                .filter(p -> !Boolean.FALSE.equals(p.getActive()))
                .orElseThrow(() -> new ProductNotFoundException("Product not found with id: " + productId));

        int current = product.getQuantity() == null ? 0 : product.getQuantity();
        int updated = current + delta;
        if (updated < 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Insufficient stock for adjustment");
        }
        product.setQuantity(updated);
        return ProductMappingHelper.map(productRepository.save(product));
    }

    private Category resolveCategory(ProductDto dto) {
        if (dto.getCategoryDto() == null) return null;
        Integer id = dto.getCategoryDto().getCategoryId();
        if (id == null || id <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid categoryId");
        }
        return categoryRepository.findById(id).orElseThrow(
                () -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category does not exist"));
    }

    @Override
    @Transactional
    public void deleteById(Integer productId) {
        log.debug("Soft-delete product id={}", productId);
        productRepository.findLocked(productId)
                .filter(p -> !Boolean.FALSE.equals(p.getActive()))
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + productId))
                .setActive(false);
    }
}
