package com.ecommerce.productservice.dto;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;
import jakarta.validation.constraints.*;

import java.io.Serial;
import java.io.Serializable;
import java.util.List;

@NoArgsConstructor
@AllArgsConstructor
@Data
@Builder
public class ProductDto implements Serializable {
    @Serial
    private static final long serialVersionUID = 1L;

    private Integer productId;
    @NotBlank @Size(max = 255)
    private String productTitle;
    @Size(max = 255)
    @Pattern(regexp = "^(/|https?://).*$", message = "Image URL must be a relative path or HTTP(S) URL")
    private String imageUrl;
    @Size(max = 255)
    private String sku;
    @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2)
    private BigDecimal priceUnit;
    @PositiveOrZero @Digits(integer = 12, fraction = 2)
    private BigDecimal originalPrice;
    private BigDecimal averageRating;
    private Integer reviewCount;
    @Positive @Max(60)
    private Integer warrantyMonths;
    private String specsJson;
    private String colorsJson;
    private List<String> galleryImages;
    @Size(max = 5000)
    private String description;
    @NotNull @PositiveOrZero
    private Integer quantity;
    private Long version;
    @Size(max = 255)
    private String brand;
    @Size(max = 255)
    private String cpu;
    @Size(max = 255)
    private String gpu;
    @Pattern(regexp = "integrated|dedicated")
    private String gpuType;
    @Positive
    private Integer ramGb;
    @Positive
    private Integer ssdGb;
    @Size(max = 255)
    private String screen;

    @JsonProperty("category")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private CategoryDto categoryDto;
}
