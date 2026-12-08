package com.reglogin.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderDto(Long orderId, String orderNumber, String status, BigDecimal subtotal, BigDecimal shippingFee, BigDecimal totalAmount, String currency, String shippingName, String shippingPhone, String shippingAddress, String notes, List<OrderItemDto> items, LocalDateTime createdAt, LocalDateTime updatedAt, String paymentStatus, String paymentMethod) {
}
