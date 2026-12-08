package com.reglogin.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * Validated payload for admin product create/update.
 *
 * rating is an optional merchandising value (0-5). reviewCount is deliberately
 * absent: the number of reviews must always come from the real reviews table,
 * never from an admin text box.
 */
public class AdminProductRequest {

    private static final String URL_PATTERN = "^$|^(https?)://\\S+$";

    @NotBlank(message = "Product name is required")
    @Size(max = 255, message = "Product name must be at most 255 characters")
    private String productName;

    @NotBlank(message = "Category is required")
    @Size(max = 100, message = "Category must be at most 100 characters")
    private String category;

    @Size(max = 120, message = "Brand must be at most 120 characters")
    private String brand;

    @Size(max = 2000, message = "Description is too long")
    private String description;

    @Size(max = 2000, message = "Benefits are too long")
    private String benefits;

    @DecimalMin(value = "0.01", message = "Price must be greater than zero")
    @Digits(integer = 8, fraction = 2, message = "Price must have at most 8 whole digits and 2 decimals")
    private BigDecimal price;

    @DecimalMin(value = "0.01", message = "Discount price must be greater than zero")
    @Digits(integer = 8, fraction = 2, message = "Discount price must have at most 8 whole digits and 2 decimals")
    private BigDecimal discountPrice;

    @Size(max = 255, message = "Offer text must be at most 255 characters")
    private String offerText;

    /**
     * Optional storefront display rating, 0.0-5.0. Zero (or blank) clears it.
     * The number of reviews is never derived from this value.
     */
    @DecimalMin(value = "0.0", message = "Rating cannot be negative")
    @DecimalMax(value = "5.0", message = "Rating cannot exceed 5")
    @Digits(integer = 1, fraction = 1, message = "Rating must have at most one decimal place")
    private BigDecimal rating;

    @Min(value = 0, message = "Stock quantity cannot be negative")
    private Integer stockQuantity;

    private Boolean available;

    /** Legacy single-image field kept for older admin clients. */
    @Size(max = 2048, message = "Image URL is too long")
    @Pattern(regexp = URL_PATTERN, message = "Image URL must start with http:// or https://")
    private String imageUrl;

    @Size(max = 1, message = "A product can have at most 1 image")
    private List<
            @NotBlank(message = "Image URL cannot be blank")
            @Size(max = 2048, message = "Image URL is too long")
            @Pattern(regexp = URL_PATTERN, message = "Image URL must start with http:// or https://")
                    String> imageUrls;

    @JsonIgnore
    @AssertTrue(message = "Price is required when a discount price is set, and discount price cannot exceed price")
    public boolean isPriceRangeValid() {
        if (discountPrice == null) {
            return true;
        }
        if (price == null) {
            return false;
        }
        return discountPrice.compareTo(price) <= 0;
    }

    public String getProductName() {
        return productName;
    }

    public void setProductName(String productName) {
        this.productName = productName;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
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

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public List<String> getImageUrls() {
        return imageUrls;
    }

    public void setImageUrls(List<String> imageUrls) {
        this.imageUrls = imageUrls;
    }
}
