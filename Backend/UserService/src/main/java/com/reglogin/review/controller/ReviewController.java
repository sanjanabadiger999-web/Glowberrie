package com.reglogin.review.controller;

import com.reglogin.auth.security.AuthenticatedUser;
import com.reglogin.review.dto.CreateReviewRequest;
import com.reglogin.review.dto.ReviewDto;
import com.reglogin.review.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Customer reviews for a catalog product.
 *   GET  /api/products/{productId}/reviews  - public, newest first
 *   POST /api/products/{productId}/reviews  - signed-in customer, one review each
 * The author is taken from the JWT principal, never from the request body.
 */
@RestController
@RequestMapping("/api/products/{productId}/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public List<ReviewDto> listReviews(@PathVariable Long productId) {
        return reviewService.getReviews(productId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewDto createReview(@PathVariable Long productId,
                                  @Valid @RequestBody CreateReviewRequest request,
                                  Authentication authentication) {
        return reviewService.createReview(productId, userId(authentication), request);
    }

    private Long userId(Authentication authentication) {
        return ((AuthenticatedUser) authentication.getPrincipal()).userId();
    }
}
