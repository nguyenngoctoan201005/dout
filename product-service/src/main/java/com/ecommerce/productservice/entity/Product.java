package com.ecommerce.productservice.entity;

import java.math.BigDecimal;

import lombok.*;
import jakarta.persistence.*;
import java.io.Serial;
import java.io.Serializable;

@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(callSuper = true, exclude = {"category"})
@Data
@Builder
@Entity
@Table(name = "products")
public final class Product extends AbstractMappedEntity implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "product_id", unique = true, nullable = false, updatable = false)
    private Integer productId;

    @Column(name = "product_title")
    private String productTitle;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(unique = true)
    private String sku;

    @Column(name = "price_unit", columnDefinition = "decimal")
    private BigDecimal priceUnit;

    @Column(name = "original_price", columnDefinition = "decimal")
    private BigDecimal originalPrice;

    @Builder.Default
    @Column(name = "average_rating", precision = 3, scale = 2, nullable = false)
    private BigDecimal averageRating = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "review_count", nullable = false)
    private Integer reviewCount = 0;

    @Builder.Default
    @Column(name = "warranty_months", nullable = false)
    private Integer warrantyMonths = 12;

    @Column(name = "specs_json", columnDefinition = "text")
    private String specsJson;

    @Column(name = "colors_json", columnDefinition = "text")
    private String colorsJson;

    @Column(name = "description", columnDefinition = "text")
    private String description;

    private Boolean active;
    private String brand;
    private String cpu;
    private String gpu;
    private String gpuType;
    private Integer ramGb;
    private Integer ssdGb;
    private String screen;

    @Column(name = "quantity")
    private Integer quantity;

    @Version
    @Builder.Default
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

}
