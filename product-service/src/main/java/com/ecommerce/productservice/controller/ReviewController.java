package com.ecommerce.productservice.controller;

import com.ecommerce.productservice.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products/{productId}/reviews")
public class ReviewController {

    private final ReviewService reviews;

    public ReviewController(ReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping
    public ReviewService.ReviewPage list(@PathVariable int productId,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "10") int size) {
        return reviews.list(productId, page, size);
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ReviewService.Review create(@PathVariable int productId,
                                       @AuthenticationPrincipal Jwt jwt,
                                       @Valid @RequestBody ReviewService.CreateReviewRequest request) {
        String authorName = jwt.getClaimAsString("name");
        if (authorName == null || authorName.isBlank()) {
            authorName = jwt.getClaimAsString("preferred_username");
        }
        return reviews.upsert(productId, jwt.getSubject(), authorName, request.rating(), request.comment());
    }

    @DeleteMapping("/{reviewId}")
    @PreAuthorize("isAuthenticated()")
    public void delete(@PathVariable int productId,
                       @PathVariable int reviewId,
                       @AuthenticationPrincipal Jwt jwt,
                       Authentication authentication) {
        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ADMIN".equals(a.getAuthority()) || "ROLE_ADMIN".equals(a.getAuthority()));
        reviews.delete(productId, reviewId, jwt.getSubject(), isAdmin);
    }
}
