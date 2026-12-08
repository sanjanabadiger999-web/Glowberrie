package com.reglogin.order.exception;

/** Checkout or order-state rule violation. Maps to a clear 4xx response. */
public class OrderValidationException extends RuntimeException {

    public OrderValidationException(String message) {
        super(message);
    }
}
