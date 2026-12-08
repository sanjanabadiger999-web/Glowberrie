package com.reglogin.auth.controller;

import com.reglogin.auth.dto.LoginRequest;
import com.reglogin.auth.dto.LoginResponse;
import com.reglogin.auth.dto.LogoutRequest;
import com.reglogin.auth.dto.RefreshRequest;
import com.reglogin.auth.dto.RefreshResponse;
import com.reglogin.auth.dto.UserDto;
import com.reglogin.auth.security.AuthenticatedUser;
import com.reglogin.auth.security.JwtService;
import com.reglogin.auth.service.AuthService;
import com.reglogin.user.dto.UpdateProfileRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    public AuthController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request,
                                               HttpServletResponse response) {
        LoginResponse result = authService.login(request);
        setAccessCookie(response, result.getAccessToken());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/refresh")
    public ResponseEntity<RefreshResponse> refresh(@Valid @RequestBody RefreshRequest request,
                                                   HttpServletResponse response) {
        RefreshResponse result = authService.refresh(request);
        setAccessCookie(response, result.getAccessToken());
        return ResponseEntity.ok(result);
    }

    @GetMapping("/me")
    public ResponseEntity<UserDto> me(Authentication authentication) {
        AuthenticatedUser principal = (AuthenticatedUser) authentication.getPrincipal();
        return ResponseEntity.ok(authService.me(principal.userId()));
    }

    /** Customer-owned profile update. Returns rotated tokens for immediate use. */
    @PutMapping("/me")
    public ResponseEntity<LoginResponse> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            Authentication authentication,
            HttpServletResponse response) {
        AuthenticatedUser principal = (AuthenticatedUser) authentication.getPrincipal();
        LoginResponse result = authService.updateProfile(principal.userId(), request);
        setAccessCookie(response, result.getAccessToken());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(@RequestBody(required = false) LogoutRequest body,
                                                      Authentication authentication,
                                                      HttpServletResponse response) {
        Long authenticatedUserId = null;
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser principal) {
            authenticatedUserId = principal.userId();
        }

        String refreshToken = (body != null) ? body.getRefreshToken() : null;
        authService.logout(refreshToken, authenticatedUserId);

        ResponseCookie clear = ResponseCookie.from(jwtService.getCookieName(), "")
                .httpOnly(true)
                .secure(jwtService.isCookieSecure())
                .sameSite(jwtService.getCookieSameSite())
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, clear.toString());

        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    private void setAccessCookie(HttpServletResponse response, String accessToken) {
        ResponseCookie cookie = ResponseCookie.from(jwtService.getCookieName(), accessToken)
                .httpOnly(true)
                .secure(jwtService.isCookieSecure())
                .sameSite(jwtService.getCookieSameSite())
                .path("/")
                .maxAge(Duration.ofSeconds(jwtService.getAccessExpirySeconds()))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}