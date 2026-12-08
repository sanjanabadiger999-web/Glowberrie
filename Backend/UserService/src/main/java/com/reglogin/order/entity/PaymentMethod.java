package com.reglogin.order.entity;

/**
 * How the customer chose to pay for an order.
 *
 * <p>RAZORPAY orders go through the online checkout. COD orders are confirmed
 * when placed; the cash is recorded as a pending payment and only becomes
 * CAPTURED when an administrator marks the order DELIVERED.</p>
 */
public enum PaymentMethod {
    RAZORPAY,
    COD
}
