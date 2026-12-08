package com.reglogin.review.service;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.product.service.ProductService;
import com.reglogin.review.dto.CreateReviewRequest;
import com.reglogin.review.dto.ReviewDto;
import com.reglogin.review.entity.ProductReview;
import com.reglogin.review.exception.DuplicateReviewException;
import com.reglogin.review.repository.ProductReviewRepository;
import com.reglogin.user.entity.User;
import com.reglogin.user.exception.UserValidationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Customer reviews for a catalog product. A review always belongs to a
 * registered customer and a product that really exists in the catalog.
 */
@Service
public class ReviewService {

    private final ProductReviewRepository reviewRepository;
    private final UserRepository userRepository;
    private final ProductService productService;

    public ReviewService(ProductReviewRepository reviewRepository,
                         UserRepository userRepository,
                         ProductService productService) {
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getReviews(Long productId) {
        // Throws 404 when the product is not in the catalog.
        productService.requireProductEntity(productId);
        return reviewRepository.findByProductIdOrderByCreatedAtDesc(productId)
                .stream()
                .map(ReviewDto::from)
                .toList();
    }

    @Transactional
    public ReviewDto createReview(Long productId, Long userId, CreateReviewRequest request) {
        productService.requireProductEntity(productId);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserValidationException("User no longer exists"));

        if (reviewRepository.existsByProductIdAndUser_UserId(productId, userId)) {
            throw new DuplicateReviewException("You have already reviewed this product");
        }

        ProductReview review = new ProductReview();
        review.setProductId(productId);
        review.setUser(user);
        review.setRating(request.getRating());
        review.setReviewText(request.getReviewText().trim());

        return ReviewDto.from(reviewRepository.save(review));
    }
}
