package com.reglogin.auth.security;

import com.reglogin.auth.exception.TokenValidationException;
import com.reglogin.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;
import java.util.UUID;

@Component
public class JwtService {

    public static final String TYPE_ACCESS = "access";
    public static final String TYPE_REFRESH = "refresh";
    public static final String CLAIM_TOKEN_TYPE = "typ";
    public static final String CLAIM_USER_ID = "uid";
    public static final String CLAIM_ROLE = "role";
    /** Sentinel 0 means the user has never changed their password. */
    public static final String CLAIM_PASSWORD_VERSION = "pver";

    private final SecretKey secretKey;
    private final long accessExpiryMinutes;
    private final long refreshExpiryHours;
    private final String issuer;
    private final String cookieName;
    private final boolean cookieSecure;
    private final String cookieSameSite;

    public JwtService(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.access.expiry.minutes:30}") long accessExpiryMinutes,
            @Value("${jwt.refresh.expiry.hours:168}") long refreshExpiryHours,
            @Value("${jwt.issuer:glowberrie-auth}") String issuer,
            @Value("${jwt.cookie.name:accessToken}") String cookieName,
            @Value("${jwt.cookie.secure:false}") boolean cookieSecure,
            @Value("${jwt.cookie.same-site:Lax}") String cookieSameSite) {

        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException(
                    "JWT_SECRET is too short: HS256 needs a secret of at least 32 bytes (256 bits) of UTF-8 text. "
                            + "Set a longer JWT_SECRET environment variable.");
        }
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);

        this.accessExpiryMinutes = accessExpiryMinutes;
        this.refreshExpiryHours = refreshExpiryHours;
        this.issuer = issuer;
        this.cookieName = cookieName;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
    }

    /**
     * Short-lived access token carrying userId, username, role, iat, exp.
     */
    public String generateAccessToken(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plus(Duration.ofMinutes(accessExpiryMinutes));

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getUsername())
                .issuer(issuer)
                .claim(CLAIM_TOKEN_TYPE, TYPE_ACCESS)
                .claim(CLAIM_USER_ID, user.getUserId())
                .claim(CLAIM_ROLE, user.getRole().name())
                .claim(CLAIM_PASSWORD_VERSION, passwordVersion(user))
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(secretKey)
                .compact();
    }

    /**
     * Long-lived refresh token (stored in jwt_tokens). Marked typ=refresh so it
     * can never be accepted where an access token is required.
     */
    public String generateRefreshToken(User user) {
        Instant now = Instant.now();
        Instant expiry = now.plus(Duration.ofHours(refreshExpiryHours));

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getUsername())
                .issuer(issuer)
                .claim(CLAIM_TOKEN_TYPE, TYPE_REFRESH)
                .claim(CLAIM_USER_ID, user.getUserId())
                .claim(CLAIM_ROLE, user.getRole().name())
                .claim(CLAIM_PASSWORD_VERSION, passwordVersion(user))
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(secretKey)
                .compact();
    }

    /**
     * Parses and cryptographically validates a token: signature, issuer,
     * expiration, and that it is the expected type (access vs refresh).
     */
    public Claims parseToken(String token, String expectedType) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(secretKey)
                    .requireIssuer(issuer)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            if (!expectedType.equals(claims.get(CLAIM_TOKEN_TYPE, String.class))) {
                throw new TokenValidationException("Invalid token type");
            }
            return claims;
        } catch (TokenValidationException e) {
            throw e;
        } catch (Exception e) {
            throw new TokenValidationException("Invalid or expired token");
        }
    }

    public String getCookieName() {
        return cookieName;
    }

    public boolean isCookieSecure() {
        return cookieSecure;
    }

    public String getCookieSameSite() {
        return cookieSameSite;
    }

    public long getAccessExpirySeconds() {
        return Duration.ofMinutes(accessExpiryMinutes).toSeconds();
    }

    public long getAccessExpiryMinutes() {
        return accessExpiryMinutes;
    }

    public long getRefreshExpirySeconds() {
        return Duration.ofHours(refreshExpiryHours).toSeconds();
    }

    public long getRefreshExpiryHours() {
        return refreshExpiryHours;
    }

    /** A stable, non-secret version that changes only when the password changes. */
    private static long passwordVersion(User user) {
        return user.getPasswordChangedAt() == null
                ? 0L
                : user.getPasswordChangedAt().toInstant(ZoneOffset.UTC).toEpochMilli();
    }
}