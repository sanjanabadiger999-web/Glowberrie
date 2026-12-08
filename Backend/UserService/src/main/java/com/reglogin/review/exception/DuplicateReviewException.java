package com.reglogin.review.exception;

/** Customer already reviewed this product -> HTTP 409. */
public class DuplicateReviewException extends RuntimeException {

    public DuplicateReviewException(String message) {
        super(message);
    }
}
