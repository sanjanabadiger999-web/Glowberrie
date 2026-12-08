package com.reglogin.user.service;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.user.dto.UpdateProfileRequest;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import com.reglogin.user.exception.UserAlreadyExistsException;
import com.reglogin.user.exception.UserValidationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceProfileUpdateTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;

    private UserService userService;
    private User user;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, passwordEncoder);
        user = new User();
        user.setUserId(7L);
        user.setUsername("ada");
        user.setEmail("ada@example.com");
        user.setPhone("9876543210");
        user.setPassword("stored-hash");
        user.setRole(Role.CUSTOMER);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
    }

    @Test
    void updatesContactFieldsWithoutChangingRoleOrPassword() {
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User saved = userService.updateProfile(7L, request("ada", "new@example.com", "+91 98765-43210"));

        assertEquals("ada", saved.getUsername());
        assertEquals("new@example.com", saved.getEmail());
        assertEquals("9876543210", saved.getPhone());
        assertEquals(Role.CUSTOMER, saved.getRole());
        assertEquals("stored-hash", saved.getPassword());
        assertNull(saved.getPasswordChangedAt());
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    void updatesUsernameAndHashesPasswordWhenCurrentPasswordMatches() {
        UpdateProfileRequest request = request("ada.lovelace", "ada@example.com", "9876543210");
        request.setCurrentPassword("old-secret");
        request.setNewPassword("new-secret");
        request.setConfirmPassword("new-secret");
        when(passwordEncoder.matches("old-secret", "stored-hash")).thenReturn(true);
        when(passwordEncoder.encode("new-secret")).thenReturn("new-hash");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User saved = userService.updateProfile(7L, request);

        assertEquals("ada.lovelace", saved.getUsername());
        assertEquals("new-hash", saved.getPassword());
        assertNotNull(saved.getPasswordChangedAt());
    }

    @Test
    void rejectsUsernameAlreadyUsedByAnotherCustomer() {
        when(userRepository.existsByUsernameAndUserIdNot("sam", 7L)).thenReturn(true);

        UserAlreadyExistsException ex = assertThrows(UserAlreadyExistsException.class,
                () -> userService.updateProfile(7L, request("sam", "ada@example.com", "9876543210")));

        assertTrue(ex.getMessage().contains("Username"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void requiresCurrentPasswordBeforeChangingPassword() {
        UpdateProfileRequest request = request("ada", "ada@example.com", "9876543210");
        request.setNewPassword("new-secret");
        request.setConfirmPassword("new-secret");

        UserValidationException ex = assertThrows(UserValidationException.class,
                () -> userService.updateProfile(7L, request));

        assertTrue(ex.getMessage().contains("Current password"));
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    void rejectsIncorrectCurrentPassword() {
        UpdateProfileRequest request = request("ada", "ada@example.com", "9876543210");
        request.setCurrentPassword("wrong-secret");
        request.setNewPassword("new-secret");
        request.setConfirmPassword("new-secret");
        when(passwordEncoder.matches("wrong-secret", "stored-hash")).thenReturn(false);

        UserValidationException ex = assertThrows(UserValidationException.class,
                () -> userService.updateProfile(7L, request));

        assertTrue(ex.getMessage().contains("incorrect"));
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    void rejectsMismatchedPasswordConfirmation() {
        UpdateProfileRequest request = request("ada", "ada@example.com", "9876543210");
        request.setCurrentPassword("old-secret");
        request.setNewPassword("new-secret");
        request.setConfirmPassword("different-secret");
        when(passwordEncoder.matches("old-secret", "stored-hash")).thenReturn(true);

        UserValidationException ex = assertThrows(UserValidationException.class,
                () -> userService.updateProfile(7L, request));

        assertTrue(ex.getMessage().contains("confirmation"));
        verify(passwordEncoder, never()).encode(any());
    }

    private UpdateProfileRequest request(String username, String email, String phone) {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUsername(username);
        request.setEmail(email);
        request.setPhone(phone);
        return request;
    }
}
