package com.reglogin.product.dto;

import com.reglogin.product.entity.Product;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Public product representation served by the catalog API.
 *
 * imageUrl is null when skincare.xlsx had no image for that product, and every
 * merchandising field stays null while the catalog has no real data - the
 * frontend hides those blocks instead of showing invented values.
 */
public class ProductDto {

    private final Long pid;
    private final String category;
    private final String productName;
    private final String imageUrl;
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
    private final LocalDateTime createdAt;
    private final LocalDateTime updatedAt;

    private ProductDto(Product p) {
        this.pid = p.getPid();
        this.category = p.getCategory();
        this.productName = p.getProductName();
        this.imageUrl = firstImage(p);
        this.brand = blankToNull(p.getBrand());
        this.description = blankToNull(p.getDescription());
        this.benefits = blankToNull(p.getBenefits());
        this.price = p.getPrice();
        this.discountPrice = p.getDiscountPrice();
        this.offerText = blankToNull(p.getOfferText());
        this.rating = p.getRating();
        this.reviewCount = p.getReviewCount();
        this.stockQuantity = p.getStockQuantity();
        this.available = p.isInStock();
        this.createdAt = p.getCreatedAt();
        this.updatedAt = p.getUpdatedAt();
    }

    public static ProductDto from(Product product) {
        return new ProductDto(product);
    }

    public static List<ProductDto> from(List<Product> products) {
        return products.stream().map(ProductDto::from).toList();
    }

    private static String firstImage(Product p) {
        if (p.getImages() == null) {
            return null;
        }
        return p.getImages().stream()
                .map(i -> i.getImageUrl())
                .filter(u -> u != null && !u.isBlank())
                .findFirst()
                .map(String::trim)
                .orElse(null);
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    public Long getPid() {
        return pid;
    }

    public String getCategory() {
        return category;
    }

    public String getProductName() {
        return productName;
    }

    public String getImageUrl() {
        return imageUrl;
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

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
