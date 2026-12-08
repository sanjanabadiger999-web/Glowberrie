package com.reglogin.payment.controller;

import com.reglogin.auth.security.AuthenticatedUser;
import com.reglogin.payment.service.RazorpayService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/payments/razorpay")
public class RazorpayController {
    private final RazorpayService razorpayService;

    public RazorpayController(RazorpayService razorpayService) {
        this.razorpayService = razorpayService;
    }

    /** Whether online payment is available, and the public key id to use. */
    @GetMapping("/config")
    public ResponseEntity<?> config() {
        return ResponseEntity.ok(razorpayService.checkoutConfig());
    }

    @PostMapping("/create-order")
    public ResponseEntity<?> createOrder(@AuthenticationPrincipal AuthenticatedUser user,
                                         @RequestBody Map<String, Object> body) throws Exception {
        Long orderId = requiredLong(body, "orderId");
        return ResponseEntity.ok(razorpayService.createOrder(user.userId(), orderId));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verify(@AuthenticationPrincipal AuthenticatedUser user,
                                    @RequestBody Map<String, Object> body) throws Exception {
        String razorpayOrderId = required(body, "razorpay_order_id");
        String razorpayPaymentId = required(body, "razorpay_payment_id");
        String razorpaySignature = required(body, "razorpay_signature");
        return ResponseEntity.ok(razorpayService.verifyPayment(
                user.userId(), razorpayOrderId, razorpayPaymentId, razorpaySignature));
    }

    /**
     * Called by the browser when the customer dismisses the Razorpay modal or
     * the payment fails. Cancels the unpaid order, restores stock and puts the
     * items back into the cart.
     */
    @PostMapping("/abort")
    public ResponseEntity<?> abort(@AuthenticationPrincipal AuthenticatedUser user,
                                   @RequestBody Map<String, Object> body) {
        String razorpayOrderId = required(body, "razorpay_order_id");
        Object reasonValue = body.get("reason");
        String reason = reasonValue == null ? null : String.valueOf(reasonValue);
        return ResponseEntity.ok(razorpayService.abortPayment(user.userId(), razorpayOrderId, reason));
    }

    private static String required(Map<String, Object> body, String key) {
        Object value = body == null ? null : body.get(key);
        if (value == null || String.valueOf(value).isBlank()) {
            throw new IllegalArgumentException("Missing required field: " + key);
        }
        return String.valueOf(value);
    }

    private static Long requiredLong(Map<String, Object> body, String key) {
        String value = required(body, key);
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Invalid value for " + key);
        }
    }
}
