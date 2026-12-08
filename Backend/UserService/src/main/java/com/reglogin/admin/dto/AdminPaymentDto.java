package com.reglogin.admin.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Admin-only payment record.
 *
 * The Razorpay signature VALUE is never returned - only whether one is stored
 * and whether it verifies against the configured test-mode secret. Secrets and
 * raw provider payloads stay on the server.
 */
public record AdminPaymentDto(
        Long paymentId,
        Long orderId,
        String orderNumber,
        String orderStatus,
        Long customerId,
        String customerName,
        String customerEmail,
        BigDecimal amount,
        String currency,
        String status,
        String method,
        String failureReason,
        String razorpayOrderId,
        String razorpayPaymentId,
        Boolean signaturePresent,
        Boolean signatureVerified,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
