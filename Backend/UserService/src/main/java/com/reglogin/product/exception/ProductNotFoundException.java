package com.reglogin.product.exception;

/** Requested product id is not in the catalog -> HTTP 404. */
public class ProductNotFoundException extends RuntimeException {

    public ProductNotFoundException(String message) {
        super(message);
    }
}
