package com.reglogin.admin.dto;

import com.reglogin.order.dto.OrderItemDto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Admin-only order view. Customer, item and payment details come from real
 * rows; no field is synthesized or defaulted.
 */
public record AdminOrderDto(
        Long orderId,
        String orderNumber,
        String status,
        Long customerId,
        String customerName,
        String customerEmail,
        String customerPhone,
        String shippingName,
        String shippingPhone,
        String shippingAddress,
        String notes,
        BigDecimal subtotal,
        BigDecimal shippingFee,
        BigDecimal totalAmount,
        String currency,
        String paymentStatus,
        Long paymentId,
        String paymentMethod,
        List<OrderItemDto> items,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
