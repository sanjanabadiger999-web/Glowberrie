package com.reglogin.notification.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * The only class that talks to SMTP.
 *
 * <p>Spring Boot creates a {@link JavaMailSender} only when
 * {@code spring.mail.host} is configured (normally through the
 * {@code SPRING_MAIL_HOST} environment variable). When it is absent this
 * dispatcher logs and returns - it never throws into the checkout flow.</p>
 */
@Component
public class EmailDispatcher {

    private static final Logger log = LoggerFactory.getLogger(EmailDispatcher.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String from;
    private final String fromName;
    private final boolean enabled;

    public EmailDispatcher(ObjectProvider<JavaMailSender> mailSenderProvider,
                           @Value("${app.mail.from:no-reply@glowberrie.com}") String from,
                           @Value("${app.mail.from-name:GlowBerrie}") String fromName,
                           @Value("${app.mail.enabled:true}") boolean enabled) {
        this.mailSenderProvider = mailSenderProvider;
        this.from = from;
        this.fromName = fromName;
        this.enabled = enabled;
    }

    /**
     * Send one plain-text message. Runs on the dedicated mail executor, so the
     * caller returns immediately. Every failure is logged and swallowed: an
     * order must never be rolled back because an email could not be sent.
     */
    @Async("mailTaskExecutor")
    public void send(String to, String subject, String body) {
        if (!enabled) {
            log.debug("Email '{}' skipped: app.mail.enabled=false", subject);
            return;
        }
        if (to == null || to.isBlank()) {
            log.warn("Email '{}' skipped: recipient has no email address", subject);
            return;
        }
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null) {
            log.info("Email '{}' not sent to {}: SMTP is not configured (set SPRING_MAIL_HOST to enable)",
                    subject, mask(to));
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(to);
            message.setFrom(fromName == null || fromName.isBlank() ? from : fromName + " <" + from + ">");
            message.setSubject(subject);
            message.setText(body);
            sender.send(message);
            log.info("Email '{}' sent to {}", subject, mask(to));
        } catch (Exception ex) {
            // Never rethrow: this method is fire-and-forget and must not break a
            // committed order or surface a stack trace to the customer.
            log.error("Email '{}' could not be sent to {}", subject, mask(to), ex);
        }
    }

    /** Log-safe recipient: keeps the domain, hides most of the local part. */
    static String mask(String email) {
        int at = email.indexOf('@');
        if (at <= 1) {
            return "***";
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}
