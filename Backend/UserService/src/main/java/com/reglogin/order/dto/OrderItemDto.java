package com.reglogin.order.dto;

import java.math.BigDecimal;

public record OrderItemDto(Long orderItemId, Integer productId, String productName, String productImageUrl, BigDecimal unitPrice, Integer quantity, BigDecimal subtotal) {
}
