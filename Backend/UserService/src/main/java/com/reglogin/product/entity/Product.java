package com.reglogin.product.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Catalog product, read from the ecommerce_db database (owned by the catalog
 * importer; the image URLs are the exact values from skincare.xlsx).
 *
 * {@code catalog} is used rather than {@code schema}: on MySQL the two are
 * equivalent, and Hibernate 6 only emits the cross-database qualifier when
 * {@code catalog} is set (with {@code schema} it silently generated
 * "glowberrie.product" and every catalog query 500'd).
 *
 * Merchandising columns (brand/description/price/rating/stock/...) are nullable
 * because skincare.xlsx does not contain them. Nothing here is ever invented:
 * a missing value stays null and the FE renders that block only when present.
 */
@Entity
@Table(name = "product", catalog = "ecommerce_db")
public class Product {

    @Id
    @Column(name = "pid")
    private Long pid;

    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "product_name", nullable = false, length = 255)
    private String productName;

    @Column(name = "brand", length = 120)
    private String brand;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "benefits", columnDefinition = "TEXT")
    private String benefits;

    @Column(name = "price", precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "discount_price", precision = 10, scale = 2)
    private BigDecimal discountPrice;

    @Column(name = "offer_text", length = 255)
    private String offerText;

    @Column(name = "rating", precision = 2, scale = 1)
    private BigDecimal rating;

    @Column(name = "review_count", nullable = false)
    private Integer reviewCount;

    @Column(name = "stock_quantity")
    private Integer stockQuantity;

    @Column(name = "available", nullable = false)
    private Boolean available;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "product", fetch = FetchType.LAZY)
    private List<ProductImage> images = new ArrayList<>();

    public Product() {
    }

    /** True only when the row says so AND a known stock level allows it. */
    public boolean isInStock() {
        if (!Boolean.TRUE.equals(available)) {
            return false;
        }
        return stockQuantity == null || stockQuantity > 0;
    }

    public Long getPid() {
        return pid;
    }

    public void setPid(Long pid) {
        this.pid = pid;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getProductName() {
        return productName;
    }

    public void setProductName(String productName) {
        this.productName = productName;
    }

    public String getBrand() {
        return brand;
    }

    public void setBrand(String brand) {
        this.brand = brand;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getBenefits() {
        return benefits;
    }

    public void setBenefits(String benefits) {
        this.benefits = benefits;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public BigDecimal getDiscountPrice() {
        return discountPrice;
    }

    public void setDiscountPrice(BigDecimal discountPrice) {
        this.discountPrice = discountPrice;
    }

    /**
     * The price a customer actually pays: the discount price when it is a
     * positive amount no higher than the list price, otherwise the list price.
     * Returns null when no price was ever entered - never a guessed value.
     */
    public BigDecimal getEffectivePrice() {
        if (price == null) {
            return null;
        }
        if (discountPrice != null
                && discountPrice.signum() > 0
                && discountPrice.compareTo(price) <= 0) {
            return discountPrice;
        }
        return price;
    }

    public String getOfferText() {
        return offerText;
    }

    public void setOfferText(String offerText) {
        this.offerText = offerText;
    }

    public BigDecimal getRating() {
        return rating;
    }

    public void setRating(BigDecimal rating) {
        this.rating = rating;
    }

    public Integer getReviewCount() {
        return reviewCount;
    }

    public void setReviewCount(Integer reviewCount) {
        this.reviewCount = reviewCount;
    }

    public Integer getStockQuantity() {
        return stockQuantity;
    }

    public void setStockQuantity(Integer stockQuantity) {
        this.stockQuantity = stockQuantity;
    }

    public Boolean getAvailable() {
        return available;
    }

    public void setAvailable(Boolean available) {
        this.available = available;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public List<ProductImage> getImages() {
        return images;
    }

    public void setImages(List<ProductImage> images) {
        this.images = images;
    }
}
