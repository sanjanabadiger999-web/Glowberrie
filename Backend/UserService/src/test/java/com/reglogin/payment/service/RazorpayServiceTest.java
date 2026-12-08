package com.reglogin.payment.service;

import com.razorpay.PaymentClient;
import com.razorpay.RazorpayClient;
import com.reglogin.auth.repository.UserRepository;
import com.reglogin.notification.service.NotificationService;
import com.reglogin.order.dto.OrderDto;
import com.reglogin.order.entity.Order;
import com.reglogin.order.entity.OrderStatus;
import com.reglogin.order.entity.PaymentMethod;
import com.reglogin.order.repository.OrderRepository;
import com.reglogin.order.service.OrderService;
import com.reglogin.payment.config.RazorpayConfig;
import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.entity.PaymentStatus;
import com.reglogin.payment.repository.PaymentRepository;
import com.reglogin.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RazorpayServiceTest {

    @Mock private ObjectProvider<RazorpayClient> razorpayClientProvider;
    @Mock private RazorpayConfig razorpayConfig;
    @Mock private OrderRepository orderRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private UserRepository userRepository;
    @Mock private OrderService orderService;
    @Mock private NotificationService notificationService;

    private RazorpayService razorpayService;

    @BeforeEach
    void setUp() {
        razorpayService = new RazorpayService(
                razorpayClientProvider, razorpayConfig, orderRepository,
                paymentRepository, userRepository, orderService, notificationService);
    }

    @Test
    void createOrderRefusesCashOnDeliveryOrder() {
        Payment payment = payment(PaymentStatus.PENDING, OrderStatus.CONFIRMED);
        payment.getOrder().setPaymentMethod(PaymentMethod.COD);
        when(orderRepository.findById(41L)).thenReturn(Optional.of(payment.getOrder()));
        when(userRepository.findById(1L)).thenReturn(Optional.of(payment.getUser()));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> razorpayService.createOrder(1L, 41L));

        assertTrue(ex.getMessage().contains("delivery"));
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void abortDelegatesToOrderCancellationAndReportsCartRestored() {
        Payment payment = payment(PaymentStatus.PENDING, OrderStatus.PENDING);
        when(paymentRepository.findByRazorpayOrderId("rzp_order_1")).thenReturn(Optional.of(payment));
        when(orderService.cancelAfterFailedPayment(1L, 41L, "Checkout dismissed"))
                .thenReturn(orderDto(OrderStatus.CANCELLED));

        Map<String, Object> result = razorpayService.abortPayment(
                1L, "rzp_order_1", "Checkout dismissed");

        assertEquals(true, result.get("cancelled"));
        assertEquals(false, result.get("already_cancelled"));
        assertEquals(true, result.get("cart_restored"));
        assertEquals("CANCELLED", result.get("status"));
        verify(orderService).cancelAfterFailedPayment(1L, 41L, "Checkout dismissed");
    }

    @Test
    void abortIsIdempotentForAnAlreadyCancelledOrder() {
        Payment payment = payment(PaymentStatus.PENDING, OrderStatus.CANCELLED);
        when(paymentRepository.findByRazorpayOrderId("rzp_order_1")).thenReturn(Optional.of(payment));

        Map<String, Object> result = razorpayService.abortPayment(
                1L, "rzp_order_1", "Checkout dismissed");

        assertEquals(true, result.get("already_cancelled"));
        assertEquals(false, result.get("cart_restored"));
        assertEquals(PaymentStatus.FAILED, payment.getStatus());
        verify(orderService, never()).cancelAfterFailedPayment(any(), any(), any());
    }

    @Test
    void abortRefusesACapturedPayment() {
        Payment payment = payment(PaymentStatus.CAPTURED, OrderStatus.CONFIRMED);
        when(paymentRepository.findByRazorpayOrderId("rzp_order_1")).thenReturn(Optional.of(payment));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> razorpayService.abortPayment(1L, "rzp_order_1", "Checkout dismissed"));

        assertTrue(ex.getMessage().contains("captured"));
        verify(orderService, never()).cancelAfterFailedPayment(any(), any(), any());
    }

    @Test
    void abortRefusesAnotherCustomersPayment() {
        Payment payment = payment(PaymentStatus.PENDING, OrderStatus.PENDING);
        payment.getUser().setUserId(2L);
        when(paymentRepository.findByRazorpayOrderId("rzp_order_1")).thenReturn(Optional.of(payment));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> razorpayService.abortPayment(1L, "rzp_order_1", "Checkout dismissed"));

        assertEquals("Payment not found", ex.getMessage());
        verify(orderService, never()).cancelAfterFailedPayment(any(), any(), any());
    }

    @Test
    void checkoutConfigReportsUnconfiguredWhenKeysAreMissing() {
        when(razorpayConfig.isConfigured()).thenReturn(false);

        Map<String, Object> config = razorpayService.checkoutConfig();

        assertEquals(false, config.get("configured"));
        assertEquals(null, config.get("key"));
        assertCheckoutMethods((Map<?, ?>) config.get("methods"));
    }

    @Test
    void verifiedPaymentRecordsTheRazorpayMethod() throws Exception {
        RazorpayClient client = mock(RazorpayClient.class);
        PaymentClient payments = mock(PaymentClient.class);
        client.payments = payments;
        com.razorpay.Payment remote = mock(com.razorpay.Payment.class);
        when(razorpayClientProvider.getIfAvailable()).thenReturn(client);
        when(razorpayConfig.getKeySecret()).thenReturn("test_secret");
        when(payments.fetch("pay_upi_1")).thenReturn(remote);
        when(remote.get("method")).thenReturn("upi");

        Payment payment = payment(PaymentStatus.PENDING, OrderStatus.PENDING);
        when(paymentRepository.findByRazorpayOrderId("rzp_order_1")).thenReturn(Optional.of(payment));
        when(paymentRepository.findByRazorpayPaymentId("pay_upi_1")).thenReturn(Optional.empty());

        razorpayService = new RazorpayService(
                razorpayClientProvider, razorpayConfig, orderRepository,
                paymentRepository, userRepository, orderService, notificationService);
        String signature = hmacSha256("rzp_order_1|pay_upi_1", "test_secret");

        Map<String, Object> result = razorpayService.verifyPayment(
                1L, "rzp_order_1", "pay_upi_1", signature);

        assertEquals(true, result.get("verified"));
        assertEquals(PaymentStatus.CAPTURED, payment.getStatus());
        assertEquals("upi", payment.getMethod());
        verify(paymentRepository).save(payment);
        verify(notificationService).orderStatusChanged(payment.getOrder(),
                OrderStatus.PENDING, OrderStatus.CONFIRMED);
    }

    private void assertCheckoutMethods(Map<?, ?> methods) {
        assertEquals(true, methods.get("upi"));
        assertEquals(true, methods.get("card"));
        assertEquals(true, methods.get("netbanking"));
        assertEquals(true, methods.get("wallet"));
        assertEquals(true, methods.get("emi"));
    }

    private String hmacSha256(String payload, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }

    private Payment payment(PaymentStatus paymentStatus, OrderStatus orderStatus) {
        User user = new User();
        user.setUserId(1L);
        user.setUsername("ada");
        user.setEmail("ada@example.com");

        Order order = new Order();
        order.setOrderId(41L);
        order.setOrderNumber("GB-TEST");
        order.setUser(user);
        order.setStatus(orderStatus);
        order.setSubtotal(new BigDecimal("100.00"));
        order.setShippingFee(BigDecimal.ZERO);
        order.setTotalAmount(new BigDecimal("100.00"));
        order.setCurrency("INR");
        order.setItems(List.of());

        Payment payment = new Payment();
        payment.setPaymentId(77L);
        payment.setOrder(order);
        payment.setUser(user);
        payment.setRazorpayOrderId("rzp_order_1");
        payment.setAmount(new BigDecimal("100.00"));
        payment.setCurrency("INR");
        payment.setStatus(paymentStatus);
        return payment;
    }

    private OrderDto orderDto(OrderStatus status) {
        return new OrderDto(41L, "GB-TEST", status.name(), new BigDecimal("100.00"),
                BigDecimal.ZERO, new BigDecimal("100.00"), "INR", "Ada", "9876543210",
                "12 Example Street", null, List.of(), LocalDateTime.now(), LocalDateTime.now(),
                "FAILED", "RAZORPAY");
    }
}
