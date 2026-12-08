package com.reglogin.user.service;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.user.dto.SignupRequest;
import com.reglogin.user.dto.SignupResponse;
import com.reglogin.user.dto.UpdateProfileRequest;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import com.reglogin.user.exception.UserAlreadyExistsException;
import com.reglogin.user.exception.UserValidationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public SignupResponse register(SignupRequest request) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();
        String phone = normalizePhone(request.getPhone());

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new UserValidationException("Password and Confirm Password do not match");
        }

        if (userRepository.existsByUsername(username)) {
            throw new UserAlreadyExistsException("Username is already registered: " + username);
        }

        if (userRepository.existsByEmail(email)) {
            throw new UserAlreadyExistsException("Email is already registered: " + email);
        }

        if (userRepository.existsByPhone(phone)) {
            throw new UserAlreadyExistsException("Phone number is already registered: " + phone);
        }

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPhone(phone);
        // Only the BCrypt hash is ever stored - never the plain-text password.
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        // Public registration can only ever create CUSTOMER accounts.
        user.setRole(Role.CUSTOMER);

        User saved = userRepository.save(user);
        // created_at/updated_at are populated by MySQL defaults.

        // Never log or return the password (hash or plain text).
        log.info("Registered user id={} username={} email={} phone={} role={}",
                saved.getUserId(), saved.getUsername(), saved.getEmail(),
                saved.getPhone(), saved.getRole());

        return new SignupResponse("User registered successfully");
    }

    /**
     * Updates only customer-owned fields. Role is never accepted from the
     * browser, and a password change requires the current password plus a
     * matching confirmation. Callers rotate tokens afterwards because a
     * username change invalidates the subject of the old access token.
     */
    @Transactional
    public User updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserValidationException("User not found"));

        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();
        String phone = normalizePhone(request.getPhone());

        if (userRepository.existsByUsernameAndUserIdNot(username, userId)) {
            throw new UserAlreadyExistsException("Username is already registered: " + username);
        }
        if (userRepository.existsByEmailAndUserIdNot(email, userId)) {
            throw new UserAlreadyExistsException("Email is already registered: " + email);
        }
        if (userRepository.existsByPhoneAndUserIdNot(phone, userId)) {
            throw new UserAlreadyExistsException("Phone number is already registered: " + phone);
        }

        String newPassword = request.getNewPassword();
        boolean changingPassword = newPassword != null && !newPassword.isBlank();
        if (changingPassword) {
            if (request.getCurrentPassword() == null || request.getCurrentPassword().isBlank()) {
                throw new UserValidationException("Current password is required to change your password");
            }
            if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
                throw new UserValidationException("Current password is incorrect");
            }
            if (!newPassword.equals(request.getConfirmPassword())) {
                throw new UserValidationException("New password and confirmation do not match");
            }
        }

        user.setUsername(username);
        user.setEmail(email);
        user.setPhone(phone);
        if (changingPassword) {
            user.setPassword(passwordEncoder.encode(newPassword));
            user.setPasswordChangedAt(LocalDateTime.now(ZoneOffset.UTC));
        }

        User saved = userRepository.save(user);
        log.info("Updated profile for user id={} username={}", saved.getUserId(), saved.getUsername());
        return saved;
    }

    /**
     * Stores the bare 10-digit mobile number so uniqueness is meaningful:
     * "+91 98765-43210", "+919876543210" and "9876543210" all collapse to
     * "9876543210". The DTO pattern has already rejected anything malformed.
     */
    private String normalizePhone(String rawPhone) {
        String digits = rawPhone == null ? "" : rawPhone.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        }
        return digits;
    }
}