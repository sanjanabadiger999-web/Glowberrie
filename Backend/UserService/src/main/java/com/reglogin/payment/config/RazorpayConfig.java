package com.reglogin.payment.config;

import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Razorpay credentials and client.
 *
 * <p>The client bean is created only when BOTH the key id and secret are
 * present. A deployment without payment credentials therefore still starts and
 * serves the catalogue, auth, cart and orders; only the payment endpoints
 * report that online payment is not configured. Secrets are read from the
 * environment and never logged.</p>
 */
@Configuration
public class RazorpayConfig {

    private static final Logger log = LoggerFactory.getLogger(RazorpayConfig.class);

    @Value("${razorpay.key.id:}")
    private String keyId;

    @Value("${razorpay.key.secret:}")
    private String keySecret;

    @Bean
    @ConditionalOnExpression("'${razorpay.key.id:}' != '' && '${razorpay.key.secret:}' != ''")
    public RazorpayClient razorpayClient() throws RazorpayException {
        log.info("Initializing Razorpay client for key id ending in ...{}", lastFour(keyId));
        return new RazorpayClient(keyId, keySecret);
    }

    public boolean isConfigured() {
        return keyId != null && !keyId.isBlank()
                && keySecret != null && !keySecret.isBlank();
    }

    public String getKeyId() {
        return keyId;
    }

    public String getKeySecret() {
        return keySecret;
    }

    private static String lastFour(String value) {
        if (value == null || value.length() <= 4) {
            return "****";
        }
        return value.substring(value.length() - 4);
    }
}
