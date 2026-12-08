package com.reglogin.user.bootstrap;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * One-time, environment-driven provisioning of the first administrator.
 *
 * <p>There is deliberately no public endpoint that can create or promote an
 * ADMIN: the only way to obtain the first administrator is to supply
 * {@code ADMIN_USERNAME}, {@code ADMIN_EMAIL} and {@code ADMIN_PASSWORD} to the
 * running application. The password is hashed with the application's existing
 * BCrypt {@link PasswordEncoder} and only the hash is stored.
 *
 * <p>Safety rules:
 * <ul>
 *   <li>If any ADMIN already exists the provisioner does nothing, so a restart
 *       can never create a duplicate administrator.</li>
 *   <li>If the configured username/email is already used by a non-admin the
 *       provisioner refuses to promote that account and does nothing.</li>
 *   <li>Passwords are never logged, returned or stored in plain text.</li>
 * </ul>
 */
@Component
public class AdminAccountProvisioner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountProvisioner.class);

    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Pattern USERNAME = Pattern.compile("^[A-Za-z0-9._-]{3,255}$");
    private static final Pattern PHONE = Pattern.compile("^[6-9]\\d{9}$");
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean enabled;
    private final String username;
    private final String email;
    private final String password;
    private final String phone;

    public AdminAccountProvisioner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${admin.bootstrap.enabled:true}") boolean enabled,
            @Value("${admin.bootstrap.username:}") String username,
            @Value("${admin.bootstrap.email:}") String email,
            @Value("${admin.bootstrap.password:}") String password,
            @Value("${admin.bootstrap.phone:}") String phone) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.enabled = enabled;
        this.username = username;
        this.email = email;
        this.password = password;
        this.phone = phone;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) {
            log.debug("Admin bootstrap disabled (ADMIN_BOOTSTRAP_ENABLED=false).");
            return;
        }

        if (isBlank(username) || isBlank(email) || isBlank(password)) {
            // This is the normal path for local development: no ADMIN_* set,
            // so nothing is provisioned and no secrets are required.
            log.debug("Admin bootstrap not configured; skipping.");
            return;
        }

        String adminUsername = username.trim();
        String adminEmail = email.trim().toLowerCase();
        // Passwords are used verbatim: never trim, never normalise.
        String adminPassword = password;

        if (!USERNAME.matcher(adminUsername).matches()) {
            log.warn("Admin bootstrap skipped: ADMIN_USERNAME must be 3-255 characters "
                    + "using letters, digits, dot, underscore or hyphen.");
            return;
        }
        if (!EMAIL.matcher(adminEmail).matches()) {
            log.warn("Admin bootstrap skipped: ADMIN_EMAIL is not a valid email address.");
            return;
        }
        if (adminPassword.length() < MIN_PASSWORD_LENGTH) {
            log.warn("Admin bootstrap skipped: ADMIN_PASSWORD must be at least {} characters.",
                    MIN_PASSWORD_LENGTH);
            return;
        }

        // 1. Idempotency: if the configured account is already an ADMIN there is
        //    nothing to do. This makes restarts safe.
        Optional<User> byUsername = userRepository.findByUsername(adminUsername);
        Optional<User> byEmail = userRepository.findByEmail(adminEmail);
        if (byUsername.isPresent() || byEmail.isPresent()) {
            User existing = byUsername.orElseGet(byEmail::get);
            if (existing.getRole() == Role.ADMIN) {
                log.info("Admin bootstrap: ADMIN account '{}' already exists; no changes made.",
                        existing.getUsername());
            } else {
                // Never promote an existing customer implicitly. An operator must
                // change the role deliberately (and with approval).
                log.warn("Admin bootstrap: username '{}' or email '{}' already belongs to a "
                                + "non-admin account; refusing to promote it. No changes made.",
                        adminUsername, adminEmail);
            }
            return;
        }

        // 2. First-admin only: if some other ADMIN already exists, leave the
        //    database untouched rather than silently creating a second one.
        long adminCount = userRepository.countByRole(Role.ADMIN);
        if (adminCount > 0) {
            log.info("Admin bootstrap: an ADMIN account already exists (count={}); "
                    + "skipping provisioning of '{}'.", adminCount, adminUsername);
            return;
        }

        String adminPhone = resolvePhone();
        if (adminPhone == null) {
            log.warn("Admin bootstrap skipped: ADMIN_PHONE is invalid or no free placeholder "
                    + "phone number could be generated.");
            return;
        }

        User admin = new User();
        admin.setUsername(adminUsername);
        admin.setEmail(adminEmail);
        admin.setPhone(adminPhone);
        // Only the BCrypt hash is stored; the plain-text password is discarded.
        admin.setPassword(passwordEncoder.encode(adminPassword));
        admin.setRole(Role.ADMIN);

        User saved = userRepository.save(admin);
        // Never log the password (plain or hashed).
        log.info("Admin bootstrap: created ADMIN account id={} username={} email={}",
                saved.getUserId(), saved.getUsername(), saved.getEmail());
    }

    /**
     * Returns ADMIN_PHONE when it is a valid Indian mobile number, otherwise a
     * unique synthetic placeholder (the users.phone column is NOT NULL UNIQUE).
     */
    private String resolvePhone() {
        if (!isBlank(phone)) {
            String digits = phone.replaceAll("\\D", "");
            if (digits.length() == 12 && digits.startsWith("91")) {
                digits = digits.substring(2);
            }
            if (PHONE.matcher(digits).matches() && !userRepository.existsByPhone(digits)) {
                return digits;
            }
            return null;
        }

        for (int attempt = 0; attempt < 25; attempt++) {
            StringBuilder candidate = new StringBuilder("9");
            for (int i = 0; i < 9; i++) {
                candidate.append(RANDOM.nextInt(10));
            }
            String generated = candidate.toString();
            if (!userRepository.existsByPhone(generated)) {
                return generated;
            }
        }
        return null;
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
