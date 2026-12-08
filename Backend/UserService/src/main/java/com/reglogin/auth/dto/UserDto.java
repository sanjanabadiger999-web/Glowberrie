package com.reglogin.auth.dto;

/**
 * Public user representation. Never contains the password or password hash.
 */
public class UserDto {

    private final Long userId;
    private final String username;
    private final String email;
    private final String phone;
    private final String role;

    public UserDto(Long userId, String username, String email, String phone, String role) {
        this.userId = userId;
        this.username = username;
        this.email = email;
        this.phone = phone;
        this.role = role;
    }

    public Long getUserId() {
        return userId;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getRole() {
        return role;
    }
}