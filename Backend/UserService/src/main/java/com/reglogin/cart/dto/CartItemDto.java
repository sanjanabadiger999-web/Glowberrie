package com.reglogin.cart.dto;

import java.math.BigDecimal;

public class CartItemDto {

    private final Long productId;
    private final String productName;
    private final String category;
    private final String imageUrl;
    private final BigDecimal unitPrice;
    private final int quantity;
    private final BigDecimal totalPrice;

    public CartItemDto(Long productId, String productName, String category,
                       String imageUrl, BigDecimal unitPrice, int quantity,
                       BigDecimal totalPrice) {
        this.productId = productId;
        this.productName = productName;
        this.category = category;
        this.imageUrl = imageUrl;
        this.unitPrice = unitPrice;
        this.quantity = quantity;
        this.totalPrice = totalPrice;
    }

    public Long getProductId() {
        return productId;
    }

    public String getProductName() {
        return productName;
    }

    public String getCategory() {
        return category;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public BigDecimal getUnitPrice() {
        return unitPrice;
    }

    public int getQuantity() {
        return quantity;
    }

    public BigDecimal getTotalPrice() {
        return totalPrice;
    }
}