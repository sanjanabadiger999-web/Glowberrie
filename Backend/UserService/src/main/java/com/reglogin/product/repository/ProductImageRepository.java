package com.reglogin.product.repository;

import com.reglogin.product.entity.ProductImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Images live in ecommerce_db.product_image, exactly like the Product entity.
 * This repository never creates or migrates the table; it only manages rows.
 */
@Repository
public interface ProductImageRepository extends JpaRepository<ProductImage, Long> {

    List<ProductImage> findByProduct_PidOrderByIdAsc(Long pid);

    /** The legacy catalog table has a plain INT primary key, not auto_increment. */
    @Query("select coalesce(max(i.id), 0) + 1 from ProductImage i")
    Long findNextImageId();
}
