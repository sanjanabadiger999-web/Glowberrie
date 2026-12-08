package com.reglogin.auth.dto;

public class RefreshResponse {

    private final String message;
    private final String accessToken;
    private final String refreshToken;
    private final UserDto user;

    public RefreshResponse(String message, String accessToken, String refreshToken, UserDto user) {
        this.message = message;
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
        this.user = user;
    }

    public String getMessage() {
        return message;
    }

    public String getAccessToken() {
        return accessToken;
    }

    public String getRefreshToken() {
        return refreshToken;
    }

    public UserDto getUser() {
        return user;
    }
}