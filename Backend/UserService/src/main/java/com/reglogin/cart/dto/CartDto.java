package com.reglogin.cart.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;
import java.util.List;

/**
 * Cart response.
 *
 * itemCount  = total number of units (sum of quantities), not distinct products.
 * totalAmount = unit_price x quantity summed over items. The catalog has no price
 *              data yet, so this is null (omitted) rather than a fabricated 0.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public class CartDto {

    private final List<CartItemDto> items;
    private final int itemCount;
    private final BigDecimal totalAmount;

    public CartDto(List<CartItemDto> items, int itemCount, BigDecimal totalAmount) {
        this.items = items;
        this.itemCount = itemCount;
        this.totalAmount = totalAmount;
    }

    public List<CartItemDto> getItems() {
        return items;
    }

    public int getItemCount() {
        return itemCount;
    }

    /**
     * Always serialized (even when null) so clients can rely on a stable
     * response shape; a null value still means "the catalog has no price data",
     * never a fabricated 0.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public BigDecimal getTotalAmount() {
        return totalAmount;
    }
}
