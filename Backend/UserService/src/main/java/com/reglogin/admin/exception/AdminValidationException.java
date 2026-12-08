package com.reglogin.admin.exception;

/** Admin input that is well-formed JSON but violates GlowBerrie business rules. */
public class AdminValidationException extends RuntimeException {

    public AdminValidationException(String message) {
        super(message);
    }
}
