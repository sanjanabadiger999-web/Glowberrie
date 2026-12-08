package com.reglogin.auth.service;

import com.reglogin.auth.dto.LoginRequest;
import com.reglogin.auth.dto.LoginResponse;
import com.reglogin.auth.dto.RefreshRequest;
import com.reglogin.auth.dto.RefreshResponse;
import com.reglogin.auth.dto.UserDto;
import com.reglogin.auth.entity.JwtToken;
import com.reglogin.auth.exception.InvalidCredentialsException;
import com.reglogin.auth.exception.TokenValidationException;
import com.reglogin.auth.repository.JwtTokenRepository;
import com.reglogin.auth.repository.UserRepository;
import com.reglogin.auth.security.JwtService;
import com.reglogin.user.dto.UpdateProfileRequest;
import com.reglogin.user.entity.User;
import com.reglogin.user.service.UserService;
import io.jsonwebtoken.Claims;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final JwtTokenRepository jwtTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;

    public AuthService(
            UserRepository userRepository,
            JwtTokenRepository jwtTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            UserService userService) {

        this.userRepository = userRepository;
        this.jwtTokenRepository = jwtTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.userService = userService;
    }

    /**
     * Login with username OR email. Produces an access token (stateless JWT)
     * and a refresh token persisted as a row in jwt_tokens.
     */
    @Transactional
    public LoginResponse login(LoginRequest request) {
        String identifier = request.getUsernameOrEmail().trim();
        boolean looksLikeEmail = identifier.contains("@");

        Optional<User> maybeUser = looksLikeEmail
                ? userRepository.findByEmail(identifier.toLowerCase())
                : userRepository.findByUsername(identifier);

        User user = maybeUser.orElseThrow(() ->
                new InvalidCredentialsException("Invalid username or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new InvalidCredentialsException("Invalid username or password");
        }

        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);

        persistRefreshToken(user, refreshToken);

        return new LoginResponse(
                "Login successful",
                accessToken,
                refreshToken,
                toUserDto(user));
    }

    /**
     * Validates the presented refresh token against the stored row, then ROTATES:
     * the old row is deleted (so it can never be replayed) and a new refresh row
     * is persisted. Returns a fresh access token + new refresh token.
     */
    @Transactional
    public RefreshResponse refresh(RefreshRequest request) {
        String presented = request.getRefreshToken().trim();

        Claims claims;
        User user;
        try {
            claims = jwtService.parseToken(presented, JwtService.TYPE_REFRESH);
            Long userId = claims.get(JwtService.CLAIM_USER_ID, Long.class);
            user = userRepository.findById(userId)
                    .orElseThrow(() -> new TokenValidationException("User no longer exists"));
        } catch (TokenValidationException e) {
            throw e;
        } catch (Exception e) {
            throw new TokenValidationException("Invalid refresh token");
        }

        JwtToken stored = jwtTokenRepository.findByToken(presented)
                .orElseThrow(() -> new TokenValidationException(
                        "Refresh token has been revoked or is no longer valid"));

        if (stored.getExpiresAt() != null
                && stored.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new TokenValidationException("Refresh token has expired");
        }

        // Rotation: revoke the presented token, issue fresh ones.
        jwtTokenRepository.deleteByToken(presented);

        String newAccessToken = jwtService.generateAccessToken(user);
        String newRefreshToken = jwtService.generateRefreshToken(user);
        persistRefreshToken(user, newRefreshToken);

        return new RefreshResponse(
                "Token refreshed successfully",
                newAccessToken,
                newRefreshToken,
                toUserDto(user));
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new TokenValidationException("User no longer exists"));
        return toUserDto(user);
    }

    /**
     * Applies customer-owned profile changes and rotates both tokens. Rotation
     * matters when the username changes: access tokens carry the old username
     * as their subject and would otherwise be rejected on the next request.
     * All refresh sessions for the user are revoked so an old device cannot
     * silently restore the previous identity.
     */
    @Transactional
    public LoginResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User updated = userService.updateProfile(userId, request);

        jwtTokenRepository.deleteByUser_UserId(userId);
        String accessToken = jwtService.generateAccessToken(updated);
        String refreshToken = jwtService.generateRefreshToken(updated);
        persistRefreshToken(updated, refreshToken);

        return new LoginResponse(
                "Profile updated successfully",
                accessToken,
                refreshToken,
                toUserDto(updated));
    }

    /**
     * Logout: revokes the presented refresh token. If none is presented and an
     * authenticated user is known, revokes all of that user's refresh tokens.
     */
    @Transactional
    public void logout(String refreshToken, Long authenticatedUserId) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            jwtTokenRepository.deleteByToken(refreshToken.trim());
            return;
        }
        if (authenticatedUserId != null) {
            jwtTokenRepository.deleteByUser_UserId(authenticatedUserId);
        }
    }

    private void persistRefreshToken(User user, String refreshToken) {
        JwtToken jwtToken = new JwtToken();
        jwtToken.setUser(user);
        jwtToken.setToken(refreshToken);
        jwtToken.setExpiresAt(LocalDateTime.now().plusHours(jwtService.getRefreshExpiryHours()));
        jwtTokenRepository.save(jwtToken);
    }

    private UserDto toUserDto(User user) {
        return new UserDto(
                user.getUserId(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getRole() == null ? null : user.getRole().name());
    }
}