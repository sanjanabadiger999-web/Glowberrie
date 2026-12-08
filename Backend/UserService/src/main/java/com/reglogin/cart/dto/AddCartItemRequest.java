package com.reglogin.cart.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Add-to-cart request: productId + quantity only.
 *
 * Name/category/image/price are NOT accepted from the client - they are read
 * from the catalog by the server so a cart can never carry a spoofed product
 * name or a price the client chose. Unknown JSON fields are ignored, so an old
 * client that still sends productName/category/imageUrl keeps working.
 */
public class AddCartItemRequest {

    @NotNull(message = "productId is required")
    private Long productId;

    @NotNull(message = "quantity is required")
    @Min(value = 1, message = "quantity must be at least 1")
    private Integer quantity;

    public AddCartItemRequest() {
    }

    public Long getProductId() {
        return productId;
    }

    public void setProductId(Long productId) {
        this.productId = productId;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public void setQuantity(Integer quantity) {
        this.quantity = quantity;
    }
}
