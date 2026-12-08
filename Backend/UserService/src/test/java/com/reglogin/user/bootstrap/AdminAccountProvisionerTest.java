package com.reglogin.user.bootstrap;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminAccountProvisionerTest {

    private static final String USERNAME = "admin";
    private static final String EMAIL = "admin@glowberrie.com";
    private static final String PASSWORD = "SuperSecret!123";

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private AdminAccountProvisioner provisioner(boolean enabled, String username, String email,
                                                String password, String phone) {
        return new AdminAccountProvisioner(userRepository, passwordEncoder, enabled,
                username, email, password, phone);
    }

    @Test
    void createsAdminWhenNoAdminExists() {
        when(userRepository.findByUsername(USERNAME)).thenReturn(Optional.empty());
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(0L);
        when(userRepository.existsByPhone(anyString())).thenReturn(false);
        when(passwordEncoder.encode(PASSWORD)).thenReturn("$2a$10$hashed");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        provisioner(true, USERNAME, "  " + EMAIL + " ", PASSWORD, null).run(null);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();
        assertEquals(USERNAME, saved.getUsername());
        assertEquals(EMAIL, saved.getEmail());
        assertEquals("$2a$10$hashed", saved.getPassword());
        assertEquals(Role.ADMIN, saved.getRole());
        assertTrue(saved.getPhone().matches("^9\\d{9}$"));
        assertNotEquals(PASSWORD, saved.getPassword(), "plain-text password must never be stored");
    }

    @Test
    void usesProvidedPhoneWhenValid() {
        when(userRepository.findByUsername(USERNAME)).thenReturn(Optional.empty());
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(0L);
        when(userRepository.existsByPhone("9876543210")).thenReturn(false);
        when(passwordEncoder.encode(PASSWORD)).thenReturn("$2a$10$hashed");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        provisioner(true, USERNAME, EMAIL, PASSWORD, "+91 98765 43210").run(null);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertEquals("9876543210", captor.getValue().getPhone());
    }

    @Test
    void isIdempotentWhenConfiguredAdminAlreadyExists() {
        User existing = admin(7L);
        when(userRepository.findByUsername(USERNAME)).thenReturn(Optional.of(existing));

        provisioner(true, USERNAME, EMAIL, PASSWORD, null).run(null);

        verify(userRepository, never()).save(any(User.class));
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    void skipsWhenAnotherAdminAlreadyExists() {
        when(userRepository.findByUsername(USERNAME)).thenReturn(Optional.empty());
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.empty());
        when(userRepository.countByRole(Role.ADMIN)).thenReturn(1L);

        provisioner(true, USERNAME, EMAIL, PASSWORD, null).run(null);

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void refusesToPromoteAnExistingCustomer() {
        User customer = new User();
        customer.setUserId(9L);
        customer.setUsername(USERNAME);
        customer.setEmail(EMAIL);
        customer.setRole(Role.CUSTOMER);
        when(userRepository.findByUsername(USERNAME)).thenReturn(Optional.of(customer));

        provisioner(true, USERNAME, EMAIL, PASSWORD, null).run(null);

        verify(userRepository, never()).save(any(User.class));
        assertEquals(Role.CUSTOMER, customer.getRole());
    }

    @Test
    void doesNothingWhenDisabled() {
        provisioner(false, USERNAME, EMAIL, PASSWORD, null).run(null);

        verify(userRepository, never()).countByRole(any());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void doesNothingWhenConfigurationIncomplete() {
        provisioner(true, USERNAME, "", PASSWORD, null).run(null);
        provisioner(true, USERNAME, EMAIL, "   ", null).run(null);

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void rejectsShortPassword() {
        provisioner(true, USERNAME, EMAIL, "short", null).run(null);

        verify(userRepository, never()).save(any(User.class));
    }

    private User admin(Long id) {
        User admin = new User();
        admin.setUserId(id);
        admin.setUsername(USERNAME);
        admin.setEmail(EMAIL);
        admin.setRole(Role.ADMIN);
        return admin;
    }
}
