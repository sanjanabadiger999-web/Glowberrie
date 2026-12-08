package com.reglogin.admin.dto;

import com.reglogin.product.entity.Product;
import com.reglogin.product.entity.ProductImage;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

/** Admin-only product view. Includes every stored image and real price fields. */
public class AdminProductDto {

    private final Long pid;
    private final String productName;
    private final String category;
    private final String brand;
    private final String description;
    private final String benefits;
    private final BigDecimal price;
    private final BigDecimal discountPrice;
    private final String offerText;
    private final BigDecimal rating;
    private final Integer reviewCount;
    private final Integer stockQuantity;
    private final Boolean available;
    private final List<String> imageUrls;
    private final LocalDateTime createdAt;
    private final LocalDateTime updatedAt;

    public AdminProductDto(Product product) {
        this.pid = product.getPid();
        this.productName = product.getProductName();
        this.category = product.getCategory();
        this.brand = blankToNull(product.getBrand());
        this.description = blankToNull(product.getDescription());
        this.benefits = blankToNull(product.getBenefits());
        this.price = product.getPrice();
        this.discountPrice = product.getDiscountPrice();
        this.offerText = blankToNull(product.getOfferText());
        this.rating = product.getRating();
        this.reviewCount = product.getReviewCount();
        this.stockQuantity = product.getStockQuantity();
        this.available = product.getAvailable();
        this.imageUrls = (product.getImages() == null ? List.<ProductImage>of() : product.getImages())
                .stream()
                .map(ProductImage::getImageUrl)
                .filter(url -> url != null && !url.isBlank())
                .map(String::trim)
                .sorted(Comparator.comparing(url -> url)) // stable output; ids are not exposed
                .toList();
        this.createdAt = product.getCreatedAt();
        this.updatedAt = product.getUpdatedAt();
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    public Long getPid() {
        return pid;
    }

    public String getProductName() {
        return productName;
    }

    public String getCategory() {
        return category;
    }

    public String getBrand() {
        return brand;
    }

    public String getDescription() {
        return description;
    }

    public String getBenefits() {
        return benefits;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public BigDecimal getDiscountPrice() {
        return discountPrice;
    }

    public String getOfferText() {
        return offerText;
    }

    public BigDecimal getRating() {
        return rating;
    }

    public Integer getReviewCount() {
        return reviewCount;
    }

    public Integer getStockQuantity() {
        return stockQuantity;
    }

    public Boolean getAvailable() {
        return available;
    }

    public List<String> getImageUrls() {
        return imageUrls;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public boolean isMissingPrice() {
        return price == null;
    }

    public boolean isOfferActive() {
        return price != null && discountPrice != null && discountPrice.compareTo(price) < 0;
    }

    public boolean isOutOfStock() {
        return !Boolean.TRUE.equals(available)
                || (stockQuantity != null && stockQuantity <= 0);
    }

    /** Positive stock at or below the admin low-stock threshold of 5 units. */
    public boolean isLowStock() {
        return Boolean.TRUE.equals(available)
                && stockQuantity != null
                && stockQuantity > 0
                && stockQuantity <= 5;
    }
}
