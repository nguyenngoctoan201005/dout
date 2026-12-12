package com.ecommerce.productservice.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ProductCatalogQueryService {

    private final JdbcTemplate jdbc;

    public ProductCatalogQueryService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record FacetOption(String value, long count) {}
    public record PriceRange(BigDecimal min, BigDecimal max) {}
    public record CatalogFacets(List<FacetOption> brands, List<FacetOption> ramOptions,
                                List<FacetOption> gpuTypes, PriceRange priceRange) {}
    public record Suggestion(int productId, String productTitle, String brand, BigDecimal priceUnit, String imageUrl) {}

    public CatalogFacets facets() {
        List<FacetOption> brands = jdbc.query("""
                select brand as value, count(*) as cnt
                from products
                where coalesce(active, true) = true and brand is not null and trim(brand) <> ''
                group by brand
                order by cnt desc, brand asc
                """, (rs, n) -> new FacetOption(rs.getString("value"), rs.getLong("cnt")));

        List<FacetOption> rams = jdbc.query("""
                select cast(ram_gb as text) as value, count(*) as cnt
                from products
                where coalesce(active, true) = true and ram_gb is not null
                group by ram_gb
                order by ram_gb asc
                """, (rs, n) -> new FacetOption(rs.getString("value"), rs.getLong("cnt")));

        List<FacetOption> gpus = jdbc.query("""
                select gpu_type as value, count(*) as cnt
                from products
                where coalesce(active, true) = true and gpu_type is not null and trim(gpu_type) <> ''
                group by gpu_type
                order by cnt desc
                """, (rs, n) -> new FacetOption(rs.getString("value"), rs.getLong("cnt")));

        PriceRange range = jdbc.queryForObject("""
                select coalesce(min(price_unit), 0) as min_p, coalesce(max(price_unit), 0) as max_p
                from products
                where coalesce(active, true) = true
                """, (rs, n) -> new PriceRange(rs.getBigDecimal("min_p"), rs.getBigDecimal("max_p")));

        return new CatalogFacets(brands, rams, gpus, range);
    }

    public List<Suggestion> suggest(String query) {
        if (query == null || query.trim().length() < 2) {
            return List.of();
        }
        String pattern = "%" + query.trim().toLowerCase() + "%";
        return jdbc.query("""
                select product_id, product_title, brand, price_unit, image_url
                from products
                where coalesce(active, true) = true
                  and (lower(product_title) like ? or lower(coalesce(brand, '')) like ? or lower(coalesce(cpu, '')) like ?)
                order by review_count desc, product_id desc
                limit 6
                """, (rs, n) -> new Suggestion(
                rs.getInt("product_id"),
                rs.getString("product_title"),
                rs.getString("brand"),
                rs.getBigDecimal("price_unit"),
                rs.getString("image_url")), pattern, pattern, pattern);
    }
}
