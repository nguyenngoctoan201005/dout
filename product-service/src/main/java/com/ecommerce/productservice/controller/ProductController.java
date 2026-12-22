package com.ecommerce.productservice.controller;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import com.ecommerce.productservice.dto.ProductDto;
import com.ecommerce.productservice.service.AiReindexClient;
import com.ecommerce.productservice.service.InventorySyncClient;
import com.ecommerce.productservice.service.ProductCatalogQueryService;
import com.ecommerce.productservice.service.ProductService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("productId", "productTitle", "priceUnit", "averageRating");
    private static final Set<String> ALLOWED_SORT_DIRS = Set.of("asc", "desc");

    private final ProductService productService;
    private final ProductCatalogQueryService catalogQueries;
    private final InventorySyncClient inventorySync;
    private final AiReindexClient aiReindex;

    @Autowired
    public ProductController(ProductService productService,
                             ProductCatalogQueryService catalogQueries,
                             InventorySyncClient inventorySync,
                             AiReindexClient aiReindex) {
        this.productService = productService;
        this.catalogQueries = catalogQueries;
        this.inventorySync = inventorySync;
        this.aiReindex = aiReindex;
    }

    public ProductController(ProductService productService) {
        this(productService, null, null, null);
    }

    public record StockAdjustment(@NotNull Integer delta) {}

    @GetMapping("/facets")
    public ProductCatalogQueryService.CatalogFacets facets() {
        return catalogQueries.facets();
    }

    @GetMapping("/suggest")
    public List<ProductCatalogQueryService.Suggestion> suggest(@RequestParam(defaultValue = "") String q) {
        return catalogQueries.suggest(q);
    }

    @GetMapping
    public ResponseEntity<List<ProductDto>> findAll(
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) Integer ramGb,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String gpuType) {
        validatePriceRange(minPrice, maxPrice);
        return ResponseEntity.ok(productService.findAll(categoryId, search, brand, ramGb, minPrice, maxPrice, gpuType));
    }

    @GetMapping("/paging")
    public Page<ProductDto> page(
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) Integer ramGb,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String gpuType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "productId,desc") String sort) {
        validatePriceRange(minPrice, maxPrice);
        String[] parts = sort.split(",", -1);
        if (page < 0 || size < 1 || size > 100 || parts.length != 2
                || !ALLOWED_SORT_FIELDS.contains(parts[0])
                || !ALLOWED_SORT_DIRS.contains(parts[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid page, size or sort");
        }
        Sort ordering = Sort.by(Sort.Direction.fromString(parts[1]), parts[0]);
        if (!"productId".equals(parts[0])) ordering = ordering.and(Sort.by("productId"));
        return productService.page(categoryId, search, brand, ramGb, minPrice, maxPrice, gpuType,
                PageRequest.of(page, size, ordering));
    }

    @GetMapping("/{productId}")
    public ResponseEntity<ProductDto> findById(@PathVariable("productId") final Integer productId) {
        return ResponseEntity.ok(productService.findById(productId));
    }

    @PostMapping
    public ResponseEntity<ProductDto> save(@RequestBody @NotNull @Valid final ProductDto productDto) {
        ProductDto saved = productService.save(productDto);
        if (inventorySync != null) inventorySync.syncQuantity(saved.getProductId(), saved.getQuantity());
        if (aiReindex != null) aiReindex.triggerProductAsync(saved.getProductId());
        return ResponseEntity.ok(saved);
    }

    @PutMapping
    public ResponseEntity<ProductDto> update(@RequestBody @NotNull @Valid final ProductDto productDto) {
        ProductDto updated = productService.update(productDto);
        if (inventorySync != null) inventorySync.syncQuantity(updated.getProductId(), updated.getQuantity());
        if (aiReindex != null) aiReindex.triggerProductAsync(updated.getProductId());
        return ResponseEntity.ok(updated);
    }

    @PutMapping("/{productId}")
    public ResponseEntity<ProductDto> update(@PathVariable("productId") final Integer productId,
                                             @RequestBody @NotNull @Valid final ProductDto productDto) {
        ProductDto updated = productService.update(productId, productDto);
        if (inventorySync != null) inventorySync.syncQuantity(updated.getProductId(), updated.getQuantity());
        if (aiReindex != null) aiReindex.triggerProductAsync(updated.getProductId());
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/{productId}/stock")
    public ResponseEntity<ProductDto> adjustStock(@PathVariable("productId") final Integer productId,
                                                  @RequestBody @NotNull @Valid final StockAdjustment request) {
        ProductDto updated = productService.adjustStock(productId, request.delta());
        if (inventorySync != null) inventorySync.syncQuantity(updated.getProductId(), updated.getQuantity());
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{productId}")
    public ResponseEntity<Boolean> deleteById(@PathVariable("productId") final Integer productId) {
        productService.deleteById(productId);
        if (aiReindex != null) aiReindex.triggerDeleteAsync(productId);
        return ResponseEntity.ok(true);
    }

    private static void validatePriceRange(BigDecimal minPrice, BigDecimal maxPrice) {
        if (minPrice != null && minPrice.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "minPrice must be non-negative");
        }
        if (maxPrice != null && maxPrice.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "maxPrice must be non-negative");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "minPrice must be <= maxPrice");
        }
    }
}
