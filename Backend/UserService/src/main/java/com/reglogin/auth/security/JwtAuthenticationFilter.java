package com.reglogin.auth.security;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.user.entity.User;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Resolves the JWT access token from the Authorization: Bearer header or the
 * access-token cookie, validates it (signature, issuer, expiry, typ=access),
 * and populates the SecurityContext with the user and their role.
 *
 * Refresh tokens are rejected here because they carry typ=refresh.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = extractToken(request);

        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims claims = jwtService.parseToken(token, JwtService.TYPE_ACCESS);

                Long userId = claims.get(JwtService.CLAIM_USER_ID, Long.class);
                String username = claims.getSubject();
                String role = claims.get(JwtService.CLAIM_ROLE, String.class);

                User user = userRepository.findById(userId)
                        .filter(u -> u.getUsername().equals(username))
                        .orElseThrow(() -> new RuntimeException("User no longer exists"));

                long expectedPasswordVersion = user.getPasswordChangedAt() == null
                        ? 0L
                        : user.getPasswordChangedAt().toInstant(ZoneOffset.UTC).toEpochMilli();
                Object tokenPasswordVersion = claims.get(JwtService.CLAIM_PASSWORD_VERSION);
                if (!(tokenPasswordVersion instanceof Number)
                        || ((Number) tokenPasswordVersion).longValue() != expectedPasswordVersion) {
                    throw new RuntimeException("Password was changed");
                }

                AuthenticatedUser principal =
                        new AuthenticatedUser(user.getUserId(), user.getUsername(), user.getRole().name());

                var authorities = user.getRole() == null
                        ? List.<SimpleGrantedAuthority>of()
                        : List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));

                var authentication = new UsernamePasswordAuthenticationToken(
                        principal, null, authorities);
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (Exception e) {
                // Invalid/expired/wrong-type token: leave the context empty;
                // protected endpoints will return 401.
                log.debug("JWT authentication rejected for {}: {}", request.getRequestURI(), e.getMessage());
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    private String extractToken(HttpServletRequest request) {
        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) {
            String bearer = authorization.substring(7).trim();
            if (!bearer.isEmpty()) {
                return bearer;
            }
        }

        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if (jwtService.getCookieName().equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }
}