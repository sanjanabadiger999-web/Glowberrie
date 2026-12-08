package com.reglogin.payment.service;

import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.Utils;
import com.reglogin.auth.repository.UserRepository;
import com.reglogin.notification.service.NotificationService;
import com.reglogin.order.dto.OrderDto;
import com.reglogin.order.entity.OrderStatus;
import com.reglogin.order.entity.PaymentMethod;
import com.reglogin.order.repository.OrderRepository;
import com.reglogin.order.service.OrderService;
import com.reglogin.payment.config.RazorpayConfig;
import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.entity.PaymentStatus;
import com.reglogin.payment.repository.PaymentRepository;
import com.reglogin.user.entity.User;
import org.json.JSONObject;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Server-side Razorpay integration.
 *
 * <p>The browser never supplies an amount: every Razorpay order is created from
 * the persisted order total. Payment success is only accepted after the
 * signature is verified with the secret key. Abandoning the checkout closes the
 * pending order and restores both stock and cart.</p>
 */
@Service
public class RazorpayService {

    private static final Logger log = LoggerFactory.getLogger(RazorpayService.class);

    // Razorpay shows every method enabled on the account by default. We still
    // send this list so UPI is requested explicitly and the existing methods
    // are never dropped by a frontend change.
    private static final Map<String, Boolean> CHECKOUT_METHODS = Map.of(
            "upi", true,
            "card", true,
            "netbanking", true,
            "wallet", true,
            "emi", true
    );

    private final RazorpayClient razorpayClient;
    private final RazorpayConfig razorpayConfig;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final NotificationService notificationService;

    public RazorpayService(ObjectProvider<RazorpayClient> razorpayClientProvider,
                           RazorpayConfig razorpayConfig,
                           OrderRepository orderRepository,
                           PaymentRepository paymentRepository,
                           UserRepository userRepository,
                           OrderService orderService,
                           NotificationService notificationService) {
        this.razorpayClient = razorpayClientProvider.getIfAvailable();
        this.razorpayConfig = razorpayConfig;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
        this.notificationService = notificationService;
    }

    /** Public checkout configuration for the browser. The key id is not a secret. */
    public Map<String, Object> checkoutConfig() {
        Map<String, Object> res = new HashMap<>();
        res.put("configured", razorpayClient != null && razorpayConfig.isConfigured());
        res.put("key", razorpayConfig.isConfigured() ? razorpayConfig.getKeyId() : null);
        res.put("methods", CHECKOUT_METHODS);
        return res;
    }

    @Transactional
    public Map<String, Object> createOrder(Long userId, Long orderId) throws Exception {
        com.reglogin.order.entity.Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new IllegalStateException("Order not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalStateException("User not found"));
        if (!order.getUser().getUserId().equals(userId)) {
            throw new IllegalStateException("Order not found");
        }
        if (order.getPaymentMethod() == PaymentMethod.COD) {
            // A COD order already has its own PENDING payment row. Creating a
            // Razorpay order here would let a customer pay twice for one order.
            throw new IllegalStateException("This order is paid on delivery");
        }
        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REFUNDED) {
            throw new IllegalStateException("This order is not payable");
        }
        if (razorpayClient == null || !razorpayConfig.isConfigured()) {
            throw new IllegalStateException("Online payment is not configured");
        }

        Payment existing = paymentRepository
                .findFirstByOrder_OrderIdOrderByCreatedAtDesc(orderId)
                .orElse(null);
        if (existing != null) {
            if (existing.getStatus() == PaymentStatus.CAPTURED) {
                throw new IllegalStateException("This order is already paid");
            }
            if (existing.getStatus() == PaymentStatus.PENDING
                    && existing.getRazorpayOrderId() != null
                    && !existing.getRazorpayOrderId().isBlank()) {
                // Reuse the existing Razorpay order so a refresh or double click
                // can never create a second payable order for the same purchase.
                return paymentResponse(order, existing.getRazorpayOrderId());
            }
        }

        JSONObject orderRequest = new JSONObject();
        orderRequest.put("amount", order.getTotalAmount().multiply(BigDecimal.valueOf(100)).intValue());
        orderRequest.put("currency", order.getCurrency() != null ? order.getCurrency() : "INR");
        orderRequest.put("receipt", order.getOrderNumber());
        Order razorpayOrder = razorpayClient.orders.create(orderRequest);
        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setUser(user);
        payment.setRazorpayOrderId((String) razorpayOrder.get("id"));
        payment.setAmount(order.getTotalAmount());
        payment.setCurrency(order.getCurrency() != null ? order.getCurrency() : "INR");
        payment.setStatus(PaymentStatus.PENDING);
        paymentRepository.save(payment);
        return paymentResponse(order, (String) razorpayOrder.get("id"));
    }

    private Map<String, Object> paymentResponse(com.reglogin.order.entity.Order order, String razorpayOrderId) {
        Map<String, Object> res = new HashMap<String, Object>();
        res.put("razorpay_order_id", razorpayOrderId);
        res.put("amount", order.getTotalAmount());
        res.put("currency", order.getCurrency());
        res.put("key", razorpayConfig.getKeyId());
        res.put("order_id", order.getOrderId());
        res.put("order_number", order.getOrderNumber());
        return res;
    }

    /**
     * A rejected signature is recorded as FAILED and then reported as a 409.
     * The exception must NOT roll that write back, otherwise the local payment
     * row would stay PENDING even though the attempt was rejected. Every other
     * IllegalStateException here is raised before any write, so committing on
     * that exception type is safe.
     */
    @Transactional(noRollbackFor = IllegalStateException.class)
    public Map<String, Object> verifyPayment(Long userId, String razorpayOrderId, String razorpayPaymentId, String razorpaySignature) throws Exception {
        Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> new IllegalStateException("Payment not found"));
        if (!payment.getUser().getUserId().equals(userId)) {
            throw new IllegalStateException("Payment not found");
        }
        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            Map<String, Object> dup = new HashMap<String, Object>();
            dup.put("verified", true);
            dup.put("already_verified", true);
            dup.put("order_id", payment.getOrder().getOrderId());
            dup.put("status", payment.getOrder().getStatus().name());
            return dup;
        }
        if (payment.getStatus() == PaymentStatus.REFUNDED || payment.getStatus() == PaymentStatus.CANCELLED) {
            throw new IllegalStateException("This payment is no longer payable");
        }
        com.reglogin.order.entity.Order order = payment.getOrder();
        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REFUNDED) {
            throw new IllegalStateException("This order is no longer payable");
        }
        paymentRepository.findByRazorpayPaymentId(razorpayPaymentId).ifPresent(other -> {
            if (!other.getPaymentId().equals(payment.getPaymentId())) {
                throw new IllegalStateException("This Razorpay payment is already recorded for another order");
            }
        });
        if (razorpayClient == null || razorpayConfig.getKeySecret() == null || razorpayConfig.getKeySecret().isBlank()) {
            throw new IllegalStateException("Online payment is not configured");
        }
        JSONObject options = new JSONObject();
        options.put("razorpay_order_id", razorpayOrderId);
        options.put("razorpay_payment_id", razorpayPaymentId);
        options.put("razorpay_signature", razorpaySignature);
        boolean isValid = Utils.verifyPaymentSignature(options, razorpayConfig.getKeySecret());
        if (!isValid) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason("Invalid signature");
            paymentRepository.save(payment);
            throw new IllegalStateException("Payment verification failed");
        }
        payment.setRazorpayPaymentId(razorpayPaymentId);
        payment.setRazorpaySignature(razorpaySignature);
        payment.setStatus(PaymentStatus.CAPTURED);
        String method = fetchPaymentMethod(razorpayPaymentId);
        if (method != null && !method.isBlank()) {
            payment.setMethod(method);
        }
        paymentRepository.save(payment);
        // Stock was already reserved when the order was created, so a successful
        // payment only confirms the order - it never decrements stock again.
        if (order.getStatus() == OrderStatus.PENDING) {
            order.setStatus(OrderStatus.CONFIRMED);
            orderRepository.save(order);
            notificationService.orderStatusChanged(order, OrderStatus.PENDING, OrderStatus.CONFIRMED);
        }
        Map<String, Object> res = new HashMap<String, Object>();
        res.put("verified", true);
        res.put("order_id", order.getOrderId());
        res.put("order_number", order.getOrderNumber());
        res.put("status", order.getStatus().name());
        return res;
    }

    /**
     * Abandon a checkout that did not complete (modal dismissed or payment
     * failed). Before cancelling, Razorpay is asked whether it actually holds a
     * captured/authorised payment for this order; if it does, the order is left
     * alone so a real payment is never thrown away.
     */
    @Transactional
    public Map<String, Object> abortPayment(Long userId, String razorpayOrderId, String reason) {
        Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> new IllegalStateException("Payment not found"));
        if (!payment.getUser().getUserId().equals(userId)) {
            throw new IllegalStateException("Payment not found");
        }
        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            throw new IllegalStateException("This payment has already been captured");
        }

        com.reglogin.order.entity.Order order = payment.getOrder();
        boolean alreadyCancelled = order.getStatus() == OrderStatus.CANCELLED;

        if (!alreadyCancelled) {
            if (remotePaymentInProgress(razorpayOrderId)) {
                throw new IllegalStateException(
                        "A payment for this order is being processed. Open your orders to check its status.");
            }
            OrderDto dto = orderService.cancelAfterFailedPayment(
                    userId, order.getOrderId(), reason);
            Map<String, Object> res = new HashMap<>();
            res.put("cancelled", true);
            res.put("already_cancelled", false);
            res.put("cart_restored", true);
            res.put("order_id", dto.orderId());
            res.put("order_number", dto.orderNumber());
            res.put("status", dto.status());
            return res;
        }

        // Idempotent repeat: the order is already cancelled. Only close a
        // still-open local payment attempt; never restore stock or cart twice.
        if (payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(reason == null || reason.isBlank()
                    ? "Payment cancelled by customer" : reason);
            paymentRepository.save(payment);
        }
        Map<String, Object> res = new HashMap<>();
        res.put("cancelled", true);
        res.put("already_cancelled", true);
        res.put("cart_restored", false);
        res.put("order_id", order.getOrderId());
        res.put("order_number", order.getOrderNumber());
        res.put("status", order.getStatus().name());
        return res;
    }

    /**
     * Record how the customer actually paid (for example "upi") so admins can
     * see it. A failed lookup must never undo a signature-verified payment.
     */
    private String fetchPaymentMethod(String razorpayPaymentId) {
        if (razorpayClient == null || razorpayPaymentId == null || razorpayPaymentId.isBlank()) {
            return null;
        }
        try {
            com.razorpay.Payment remote = razorpayClient.payments.fetch(razorpayPaymentId);
            if (remote == null) {
                return null;
            }
            Object method = remote.get("method");
            return method == null ? null : String.valueOf(method);
        } catch (Exception ex) {
            log.warn("Could not record Razorpay payment method for {}; confirmation is unaffected",
                    razorpayPaymentId, ex);
            return null;
        }
    }

    private boolean remotePaymentInProgress(String razorpayOrderId) {
        if (razorpayClient == null || razorpayOrderId == null || razorpayOrderId.isBlank()) {
            return false;
        }
        try {
            List<com.razorpay.Payment> payments = razorpayClient.orders.fetchPayments(razorpayOrderId);
            if (payments == null) {
                return false;
            }
            for (com.razorpay.Payment remote : payments) {
                Object status = remote.get("status");
                String value = status == null ? "" : String.valueOf(status);
                if ("captured".equalsIgnoreCase(value) || "authorized".equalsIgnoreCase(value)) {
                    log.warn("Refusing to abort Razorpay order {}: it holds a {} payment",
                            razorpayOrderId, value);
                    return true;
                }
            }
            return false;
        } catch (Exception ex) {
            // The local state is still the source of truth. A failed status
            // probe must not trap the customer in a checkout they abandoned.
            log.warn("Could not verify Razorpay payment state for order {} before aborting",
                    razorpayOrderId, ex);
            return false;
        }
    }
}
