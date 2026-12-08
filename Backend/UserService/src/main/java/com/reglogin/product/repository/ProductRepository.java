package com.reglogin.product.repository;

import com.reglogin.product.entity.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images ORDER BY p.pid")
    List<Product> findAllWithImages();

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "WHERE LOWER(p.category) = LOWER(:category) ORDER BY p.pid")
    List<Product> findAllWithImagesByCategory(String category);

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images WHERE p.pid = :pid")
    Optional<Product> findWithImagesById(Long pid);

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "WHERE LOWER(p.productName) LIKE LOWER(CONCAT('%', :q, '%')) "
            + "   OR LOWER(p.category) LIKE LOWER(CONCAT('%', :q, '%')) "
            + "   OR LOWER(COALESCE(p.brand, '')) LIKE LOWER(CONCAT('%', :q, '%')) "
            + "ORDER BY p.pid")
    List<Product> search(@Param("q") String query);

    /** Newest first. created_at is the primary sort, pid breaks ties. */
    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "ORDER BY p.createdAt DESC, p.pid DESC")
    List<Product> findNewest(Pageable pageable);

    /** Products that are genuinely discounted right now. */
    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "WHERE p.discountPrice IS NOT NULL AND p.price IS NOT NULL "
            + "  AND p.discountPrice < p.price "
            + "ORDER BY ((p.price - p.discountPrice) / p.price) DESC, p.pid")
    List<Product> findWithActiveOffer(Pageable pageable);

    /** Same category, excluding the product itself. */
    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "WHERE LOWER(p.category) = LOWER(:category) AND p.pid <> :pid "
            + "ORDER BY p.pid")
    List<Product> findSimilar(@Param("pid") Long pid, @Param("category") String category, Pageable pageable);

    @Query("SELECT p.category AS category, COUNT(p) AS productCount FROM Product p "
            + "GROUP BY p.category ORDER BY p.category")
    List<CategoryProjection> countByCategory();

    /* ---------------- admin-only views and live counts ---------------- */

    /** Products whose price was never supplied. No placeholder price is ever generated. */
    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.images "
            + "WHERE p.price IS NULL ORDER BY p.pid")
    List<Product> findMissingPriceWithImages();

    @Query("SELECT COUNT(p) FROM Product p WHERE p.price IS NULL")
    long countMissingPrice();

    @Query("SELECT COUNT(p) FROM Product p WHERE p.price IS NOT NULL")
    long countPriced();

    @Query("SELECT COUNT(p) FROM Product p "
            + "WHERE p.price IS NOT NULL AND p.discountPrice IS NOT NULL "
            + "  AND p.discountPrice < p.price")
    long countActiveOffers();

    @Query("SELECT COUNT(p) FROM Product p "
            + "WHERE p.available = FALSE OR (p.stockQuantity IS NOT NULL AND p.stockQuantity <= 0)")
    long countOutOfStock();

    /** Positive but small stock: 5 units or fewer by GlowBerrie admin convention. */
    @Query("SELECT COUNT(p) FROM Product p "
            + "WHERE p.available = TRUE AND p.stockQuantity > 0 AND p.stockQuantity <= 5")
    long countLowStock();

    /** Pessimistic lock used by checkout so two carts cannot oversell the same row. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.pid = :pid")
    java.util.Optional<Product> findForUpdate(@Param("pid") Long pid);

    /**
     * The catalog table lives in ecommerce_db and is not managed by Flyway.
     * Explicit ids avoid depending on whether that external table is AUTO_INCREMENT.
     */
    @Query(value = "SELECT COALESCE(MAX(pid), 0) + 1 FROM ecommerce_db.product", nativeQuery = true)
    Long findNextProductId();

    interface CategoryProjection {
        String getCategory();

        long getProductCount();
    }
}
