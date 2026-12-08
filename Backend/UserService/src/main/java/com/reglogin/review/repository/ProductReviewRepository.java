package com.reglogin.review.repository;

import com.reglogin.review.entity.ProductReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductReviewRepository extends JpaRepository<ProductReview, Long> {

    List<ProductReview> findByProductIdOrderByCreatedAtDesc(Long productId);

    Optional<ProductReview> findByProductIdAndUser_UserId(Long productId, Long userId);

    boolean existsByProductIdAndUser_UserId(Long productId, Long userId);

    long countByProductId(Long productId);
}
