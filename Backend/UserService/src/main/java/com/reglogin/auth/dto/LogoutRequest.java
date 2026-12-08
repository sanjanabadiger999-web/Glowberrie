package com.reglogin.auth.dto;

/**
 * Optional body for logout. The presented refresh token is revoked.
 * If omitted, the authenticated user's refresh tokens are revoked instead.
 */
public class LogoutRequest {

    private String refreshToken;

    public String getRefreshToken() {
        return refreshToken;
    }

    public void setRefreshToken(String refreshToken) {
        this.refreshToken = refreshToken;
    }
}