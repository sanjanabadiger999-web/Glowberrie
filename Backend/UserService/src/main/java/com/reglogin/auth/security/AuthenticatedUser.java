package com.reglogin.auth.security;

/**
 * Principal placed in the SecurityContext by JwtAuthenticationFilter.
 * Holds the claims from the access token so controllers/services never need
 * to re-read the raw token to identify the caller.
 */
public record AuthenticatedUser(Long userId, String username, String role) {
}