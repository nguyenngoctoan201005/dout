package com.ecommerce.productservice.helper;

import com.ecommerce.productservice.entity.Category;
import com.ecommerce.productservice.entity.Product;
import com.ecommerce.productservice.dto.CategoryDto;
import com.ecommerce.productservice.dto.ProductDto;

public interface ProductMappingHelper {
    static ProductDto map(final Product product) {
        return ProductDto.builder()
                .productId(product.getProductId())
                .productTitle(product.getProductTitle())
                .imageUrl(product.getImageUrl())
                .sku(product.getSku())
                .priceUnit(product.getPriceUnit())
                .originalPrice(product.getOriginalPrice())
                .averageRating(product.getAverageRating())
                .reviewCount(product.getReviewCount())
                .warrantyMonths(product.getWarrantyMonths())
                .specsJson(product.getSpecsJson())
                .colorsJson(product.getColorsJson())
                .description(product.getDescription())
                .quantity(product.getQuantity())
                .version(product.getVersion())
                .brand(product.getBrand())
                .cpu(product.getCpu())
                .gpu(product.getGpu())
                .gpuType(product.getGpuType())
                .ramGb(product.getRamGb())
                .ssdGb(product.getSsdGb())
                .screen(product.getScreen())
                .categoryDto(product.getCategory() == null ? null :
                        CategoryDto.builder()
                                .categoryId(product.getCategory().getCategoryId())
                                .categoryTitle(product.getCategory().getCategoryTitle())
                                .imageUrl(product.getCategory().getImageUrl())
                                .build())
                .build();
    }

    static Product map(final ProductDto productDto) {
        return Product.builder()
                .productId(productDto.getProductId())
                .productTitle(productDto.getProductTitle())
                .imageUrl(productDto.getImageUrl())
                .sku(productDto.getSku())
                .priceUnit(productDto.getPriceUnit())
                .originalPrice(productDto.getOriginalPrice())
                .warrantyMonths(productDto.getWarrantyMonths() != null ? productDto.getWarrantyMonths() : 12)
                .specsJson(productDto.getSpecsJson())
                .colorsJson(productDto.getColorsJson())
                .description(productDto.getDescription())
                .quantity(productDto.getQuantity())
                .brand(productDto.getBrand())
                .cpu(productDto.getCpu())
                .gpu(productDto.getGpu())
                .gpuType(productDto.getGpuType())
                .ramGb(productDto.getRamGb())
                .ssdGb(productDto.getSsdGb())
                .screen(productDto.getScreen())
                .category(productDto.getCategoryDto() == null ? null :
                        Category.builder()
                                .categoryId(productDto.getCategoryDto().getCategoryId())
                                .categoryTitle(productDto.getCategoryDto().getCategoryTitle())
                                .imageUrl(productDto.getCategoryDto().getImageUrl())
                                .build())
                .build();
    }

}
