package com.reglogin.user.dto;

/**
 * Simple message envelope used by registration / logout-style responses
 * so the password hash or tokens are never leaked.
 */
public class SignupResponse {

    private final String message;

    public SignupResponse(String message) {
        this.message = message;
    }

    public String getMessage() {
        return message;
    }
}