package com.reglogin.auth.repository;

import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * Single User repository for both registration and authentication.
 */
public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    boolean existsByPhone(String phone);

    boolean existsByUsernameAndUserIdNot(String username, Long userId);

    boolean existsByEmailAndUserIdNot(String email, Long userId);

    boolean existsByPhoneAndUserIdNot(String phone, Long userId);

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    long countByRole(Role role);
}