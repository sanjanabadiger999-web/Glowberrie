package com.reglogin.review.dto;

import com.reglogin.review.entity.ProductReview;

import java.time.LocalDateTime;

/**
 * Review as shown on the product detail page. Exposes the author's public
 * username only - never the email, phone or any credential.
 */
public class ReviewDto {

    private final Long reviewId;
    private final Long productId;
    private final String username;
    private final Integer rating;
    private final String reviewText;
    private final LocalDateTime createdAt;

    private ReviewDto(ProductReview r) {
        this.reviewId = r.getReviewId();
        this.productId = r.getProductId();
        this.username = r.getUser() == null ? null : r.getUser().getUsername();
        this.rating = r.getRating();
        this.reviewText = r.getReviewText();
        this.createdAt = r.getCreatedAt();
    }

    public static ReviewDto from(ProductReview review) {
        return new ReviewDto(review);
    }

    public Long getReviewId() {
        return reviewId;
    }

    public Long getProductId() {
        return productId;
    }

    public String getUsername() {
        return username;
    }

    public Integer getRating() {
        return rating;
    }

    public String getReviewText() {
        return reviewText;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
