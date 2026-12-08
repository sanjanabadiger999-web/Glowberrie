package com.reglogin.admin.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Admin-only customer summary.
 *
 * Deliberately contains no password hash, refresh token or any other
 * authentication material: the admin console must never be able to leak it.
 */
public record AdminCustomerDto(
        Long userId,
        String username,
        String email,
        String phone,
        String role,
        long orderCount,
        long capturedPaymentCount,
        BigDecimal totalSpent,
        LocalDateTime lastOrderAt,
        LocalDateTime createdAt) {
}
