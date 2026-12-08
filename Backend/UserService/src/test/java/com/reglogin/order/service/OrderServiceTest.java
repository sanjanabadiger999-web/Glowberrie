package com.reglogin.order.service;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.cart.entity.Cart;
import com.reglogin.cart.entity.CartItem;
import com.reglogin.cart.repository.CartItemRepository;
import com.reglogin.cart.repository.CartRepository;
import com.reglogin.notification.service.NotificationService;
import com.reglogin.order.dto.CreateOrderRequest;
import com.reglogin.order.dto.OrderDto;
import com.reglogin.order.dto.UpdateOrderStatusRequest;
import com.reglogin.order.entity.Order;
import com.reglogin.order.entity.OrderItem;
import com.reglogin.order.entity.OrderStatus;
import com.reglogin.order.entity.PaymentMethod;
import com.reglogin.order.exception.OrderValidationException;
import com.reglogin.order.repository.OrderRepository;
import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.entity.PaymentStatus;
import com.reglogin.payment.repository.PaymentRepository;
import com.reglogin.product.entity.Product;
import com.reglogin.product.repository.ProductRepository;
import com.reglogin.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private CartRepository cartRepository;
    @Mock private CartItemRepository cartItemRepository;
    @Mock private UserRepository userRepository;
    @Mock private ProductRepository productRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private NotificationService notificationService;

    private OrderService orderService;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(
                orderRepository, cartRepository, cartItemRepository, userRepository,
                productRepository, paymentRepository, notificationService);
    }

    /* ------------------------------ checkout ------------------------------ */

    @Test
    void checkoutUsesLockedCatalogPriceDiscountAndDecrementsStock() {
        Product product = product(new BigDecimal("120.00"), new BigDecimal("99.00"), 5);
        CartItem item = cartItem(9L, 2, new BigDecimal("1.00"));
        stubCart(List.of(item), product);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order saved = invocation.getArgument(0);
            saved.setOrderId(31L);
            return saved;
        });

        OrderDto result = orderService.createOrder(1L, orderRequest());

        assertEquals(new BigDecimal("99.00"), result.items().get(0).unitPrice());
        assertEquals(new BigDecimal("198.00"), result.subtotal());
        assertEquals(3, product.getStockQuantity());
        verify(productRepository).findForUpdate(9L);
        ArgumentCaptor<Product> productCaptor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository).save(productCaptor.capture());
        assertEquals(3, productCaptor.getValue().getStockQuantity());
        verify(cartItemRepository).deleteAll(List.of(item));
        verify(notificationService).orderPlaced(any(Order.class));
    }

    @Test
    void checkoutRejectsUnpricedProductsWithoutSavingAnOrder() {
        Product product = product(null, null, 5);
        CartItem item = cartItem(9L, 1, new BigDecimal("10.00"));
        stubCart(List.of(item), product);

        OrderValidationException ex = assertThrows(
                OrderValidationException.class,
                () -> orderService.createOrder(1L, orderRequest()));

        assertTrue(ex.getMessage().contains("Price is missing"));
        verify(productRepository).findForUpdate(9L);
        verify(orderRepository, never()).save(any());
        verify(cartItemRepository, never()).deleteAll(any());
        verify(notificationService, never()).orderPlaced(any());
    }

    @Test
    void checkoutRejectsInsufficientStock() {
        Product product = product(new BigDecimal("100.00"), null, 1);
        CartItem item = cartItem(9L, 2, new BigDecimal("100.00"));
        stubCart(List.of(item), product);

        assertThrows(OrderValidationException.class,
                () -> orderService.createOrder(1L, orderRequest()));

        verify(productRepository, never()).save(any());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void checkoutMarksProductUnavailableWhenLastUnitIsSold() {
        Product product = product(new BigDecimal("100.00"), null, 1);
        CartItem item = cartItem(9L, 1, new BigDecimal("100.00"));
        stubCart(List.of(item), product);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        orderService.createOrder(1L, orderRequest());

        assertEquals(0, product.getStockQuantity());
        assertFalse(product.getAvailable());
    }

    @Test
    void checkoutAllowsUntrackedStockWithoutInventingAQuantity() {
        Product product = product(new BigDecimal("100.00"), null, 0);
        product.setStockQuantity(null);
        CartItem item = cartItem(9L, 2, new BigDecimal("100.00"));
        stubCart(List.of(item), product);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order saved = invocation.getArgument(0);
            saved.setOrderId(32L);
            return saved;
        });

        OrderDto result = orderService.createOrder(1L, orderRequest());

        assertEquals(new BigDecimal("200.00"), result.subtotal());
        assertNull(product.getStockQuantity());
        verify(productRepository, never()).save(any());
        verify(cartItemRepository).deleteAll(List.of(item));
    }

    @Test
    void checkoutWithCashOnDeliveryConfirmsOrderAndRecordsPendingCashPayment() {
        Product product = product(new BigDecimal("120.00"), null, 5);
        CartItem item = cartItem(9L, 2, new BigDecimal("1.00"));
        stubCart(List.of(item), product);
        AtomicReference<Payment> savedPayment = new AtomicReference<>();
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order saved = invocation.getArgument(0);
            saved.setOrderId(33L);
            return saved;
        });
        when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> {
            Payment saved = invocation.getArgument(0);
            saved.setPaymentId(90L);
            savedPayment.set(saved);
            return saved;
        });
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(33L))
                .thenAnswer(invocation -> Optional.ofNullable(savedPayment.get()));

        OrderDto result = orderService.createOrder(1L, orderRequest("COD"));

        assertEquals("CONFIRMED", result.status());
        assertEquals("COD", result.paymentMethod());
        assertEquals("PENDING", result.paymentStatus());
        assertEquals(3, product.getStockQuantity());
        assertNotNull(savedPayment.get());
        assertEquals("COD", savedPayment.get().getMethod());
        assertEquals(PaymentStatus.PENDING, savedPayment.get().getStatus());
        assertNull(savedPayment.get().getRazorpayOrderId());
        verify(notificationService).orderPlaced(any(Order.class));
    }

    @Test
    void checkoutRejectsUnknownPaymentMethod() {
        User user = new User();
        user.setUserId(1L);
        Cart cart = new Cart();
        cart.setCartId(10L);
        cart.setUserId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdForUpdate(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdOrderByItemIdAscForUpdate(10L))
                .thenReturn(List.of(cartItem(9L, 1, new BigDecimal("100.00"))));

        OrderValidationException ex = assertThrows(OrderValidationException.class,
                () -> orderService.createOrder(1L, orderRequest("CARD")));

        assertTrue(ex.getMessage().contains("payment method"));
        verify(orderRepository, never()).save(any());
        verify(paymentRepository, never()).save(any());
    }

    /* --------------------------- status changes --------------------------- */

    @Test
    void statusCanMoveForwardOneValidStep() {
        Order order = order(OrderStatus.PENDING);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
        UpdateOrderStatusRequest request = new UpdateOrderStatusRequest();
        request.setStatus("CONFIRMED");

        OrderDto result = orderService.updateStatus(41L, request);

        assertEquals("CONFIRMED", result.status());
        assertEquals(OrderStatus.CONFIRMED, order.getStatus());
        verify(notificationService).orderStatusChanged(order, OrderStatus.PENDING, OrderStatus.CONFIRMED);
    }

    @Test
    void statusCannotJumpOrMoveBackwards() {
        Order order = order(OrderStatus.PENDING);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        UpdateOrderStatusRequest jump = new UpdateOrderStatusRequest();
        jump.setStatus("DELIVERED");
        UpdateOrderStatusRequest backwards = new UpdateOrderStatusRequest();
        backwards.setStatus("PENDING");

        assertThrows(OrderValidationException.class, () -> orderService.updateStatus(41L, jump));
        assertThrows(OrderValidationException.class, () -> orderService.updateStatus(41L, backwards));
        assertEquals(OrderStatus.PENDING, order.getStatus());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void unknownStatusIsRejected() {
        Order order = order(OrderStatus.PENDING);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        UpdateOrderStatusRequest request = new UpdateOrderStatusRequest();
        request.setStatus("NONSENSE");

        assertThrows(OrderValidationException.class, () -> orderService.updateStatus(41L, request));
    }

    @Test
    void deliveringCashOnDeliveryOrderCapturesThePendingCashPayment() {
        Order order = order(OrderStatus.SHIPPED);
        order.setPaymentMethod(PaymentMethod.COD);
        Payment payment = payment(order, PaymentStatus.PENDING);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));
        UpdateOrderStatusRequest request = new UpdateOrderStatusRequest();
        request.setStatus("DELIVERED");

        OrderDto result = orderService.updateStatus(41L, request);

        assertEquals("DELIVERED", result.status());
        assertEquals(PaymentStatus.CAPTURED, payment.getStatus());
        verify(paymentRepository).save(payment);
    }

    @Test
    void adminCancellationRestoresTrackedStockAndAvailability() {
        Order order = order(OrderStatus.PENDING);
        order.setItems(List.of(orderItem(9L, 2)));
        Product product = product(new BigDecimal("100.00"), null, 0);
        product.setAvailable(false);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productRepository.findForUpdate(9L)).thenReturn(Optional.of(product));
        UpdateOrderStatusRequest request = new UpdateOrderStatusRequest();
        request.setStatus("CANCELLED");

        OrderDto result = orderService.updateStatus(41L, request);

        assertEquals("CANCELLED", result.status());
        assertEquals(2, product.getStockQuantity());
        assertTrue(product.getAvailable());
        verify(productRepository).save(product);
    }

    /* ----------------------- customer cancellation ------------------------ */

    @Test
    void customerCancellationRestoresStockAndClosesPendingPayment() {
        Order order = order(OrderStatus.CONFIRMED);
        order.setItems(List.of(orderItem(9L, 2)));
        Payment payment = payment(order, PaymentStatus.PENDING);
        Product product = product(new BigDecimal("100.00"), null, 3);

        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));
        when(productRepository.findForUpdate(9L)).thenReturn(Optional.of(product));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        OrderDto result = orderService.cancelOrder(1L, 41L);

        assertEquals("CANCELLED", result.status());
        assertEquals(5, product.getStockQuantity());
        assertEquals(PaymentStatus.CANCELLED, payment.getStatus());
        verify(notificationService).orderStatusChanged(
                order, OrderStatus.CONFIRMED, OrderStatus.CANCELLED, "Cancelled by customer");
    }

    @Test
    void customerCannotCancelAnotherCustomersOrder() {
        Order order = order(OrderStatus.PENDING);
        order.getUser().setUserId(2L);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));

        OrderValidationException ex = assertThrows(
                OrderValidationException.class, () -> orderService.cancelOrder(1L, 41L));

        assertEquals("Order not found", ex.getMessage());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void customerCannotCancelAPaidOrder() {
        Order order = order(OrderStatus.CONFIRMED);
        order.setItems(List.of(orderItem(9L, 1)));
        Payment payment = payment(order, PaymentStatus.CAPTURED);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));

        OrderValidationException ex = assertThrows(
                OrderValidationException.class, () -> orderService.cancelOrder(1L, 41L));

        assertTrue(ex.getMessage().contains("already paid"));
        assertEquals(OrderStatus.CONFIRMED, order.getStatus());
        verify(productRepository, never()).findForUpdate(anyLong());
    }

    /* --------------------- abandoned/failed payment ----------------------- */

    @Test
    void abandonedPaymentCancelsOrderRestoresStockAndCart() {
        Order order = order(OrderStatus.PENDING);
        OrderItem item = orderItem(9L, 2);
        order.setItems(List.of(item));
        Payment payment = payment(order, PaymentStatus.PENDING);
        Product product = product(new BigDecimal("100.00"), null, 3);
        Cart cart = new Cart();
        cart.setCartId(10L);
        cart.setUserId(1L);

        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));
        when(productRepository.findForUpdate(9L)).thenReturn(Optional.of(product));
        when(productRepository.findById(9L)).thenReturn(Optional.of(product));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdAndProductId(10L, 9L)).thenReturn(Optional.empty());
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        OrderDto result = orderService.cancelAfterFailedPayment(1L, 41L, "Checkout dismissed");

        assertEquals("CANCELLED", result.status());
        assertEquals(5, product.getStockQuantity());
        assertEquals(PaymentStatus.FAILED, payment.getStatus());
        assertEquals("Checkout dismissed", payment.getFailureReason());

        ArgumentCaptor<CartItem> cartCaptor = ArgumentCaptor.forClass(CartItem.class);
        verify(cartItemRepository).save(cartCaptor.capture());
        assertEquals(9L, cartCaptor.getValue().getProductId());
        assertEquals(2, cartCaptor.getValue().getQuantity());
        assertEquals("Test Serum", cartCaptor.getValue().getProductName());
        verify(notificationService).orderStatusChanged(
                order, OrderStatus.PENDING, OrderStatus.CANCELLED, "Payment was not completed");
    }

    @Test
    void abandonedPaymentIsIdempotentAndNeverRestoresTwice() {
        Order order = order(OrderStatus.CANCELLED);
        order.setItems(List.of(orderItem(9L, 2)));
        Payment payment = payment(order, PaymentStatus.FAILED);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));

        OrderDto result = orderService.cancelAfterFailedPayment(1L, 41L, "Checkout dismissed");

        assertEquals("CANCELLED", result.status());
        verify(productRepository, never()).findForUpdate(anyLong());
        verify(cartItemRepository, never()).save(any());
    }

    @Test
    void abandonedPaymentIsRefusedWhenMoneyWasCaptured() {
        Order order = order(OrderStatus.PENDING);
        order.setItems(List.of(orderItem(9L, 1)));
        Payment payment = payment(order, PaymentStatus.CAPTURED);
        when(orderRepository.findByIdForUpdate(41L)).thenReturn(Optional.of(order));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(41L))
                .thenReturn(Optional.of(payment));

        OrderValidationException ex = assertThrows(OrderValidationException.class,
                () -> orderService.cancelAfterFailedPayment(1L, 41L, "Checkout dismissed"));

        assertTrue(ex.getMessage().contains("payment"));
        assertEquals(OrderStatus.PENDING, order.getStatus());
        verify(productRepository, never()).findForUpdate(anyLong());
    }

    /* ------------------------------ helpers ------------------------------- */

    private void stubCart(List<CartItem> items, Product product) {
        User user = new User();
        user.setUserId(1L);
        Cart cart = new Cart();
        cart.setCartId(10L);
        cart.setUserId(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(cartRepository.findByUserIdForUpdate(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdOrderByItemIdAscForUpdate(10L)).thenReturn(items);
        when(productRepository.findForUpdate(9L)).thenReturn(Optional.of(product));
    }

    private Product product(BigDecimal price, BigDecimal discount, int stock) {
        Product product = new Product();
        product.setPid(9L);
        product.setProductName("Test Serum");
        product.setPrice(price);
        product.setDiscountPrice(discount);
        product.setStockQuantity(stock);
        product.setAvailable(true);
        return product;
    }

    private CartItem cartItem(Long productId, int quantity, BigDecimal snapshotPrice) {
        CartItem item = new CartItem();
        item.setItemId(100L);
        item.setProductId(productId);
        item.setProductName("Test Serum");
        item.setUnitPrice(snapshotPrice);
        item.setQuantity(quantity);
        item.setImageUrl("https://cdn.example/serum.jpg");
        return item;
    }

    private OrderItem orderItem(Long productId, int quantity) {
        OrderItem item = new OrderItem();
        item.setOrderItemId(500L);
        item.setProductId(productId.intValue());
        item.setProductName("Test Serum");
        item.setProductImageUrl("https://cdn.example/serum.jpg");
        item.setUnitPrice(new BigDecimal("100.00"));
        item.setQuantity(quantity);
        item.setSubtotal(new BigDecimal("100.00").multiply(BigDecimal.valueOf(quantity)));
        return item;
    }

    private CreateOrderRequest orderRequest() {
        return orderRequest(null);
    }

    private CreateOrderRequest orderRequest(String paymentMethod) {
        CreateOrderRequest request = new CreateOrderRequest();
        request.setShippingName("Ada Lovelace");
        request.setShippingPhone("9876543210");
        request.setShippingAddress("12 Example Street");
        request.setPaymentMethod(paymentMethod);
        return request;
    }

    private Order order(OrderStatus status) {
        User user = new User();
        user.setUserId(1L);
        user.setUsername("ada");
        user.setEmail("ada@example.com");

        Order order = new Order();
        order.setOrderId(41L);
        order.setOrderNumber("GB-TEST");
        order.setUser(user);
        order.setStatus(status);
        order.setSubtotal(BigDecimal.TEN);
        order.setShippingFee(BigDecimal.ZERO);
        order.setTotalAmount(BigDecimal.TEN);
        order.setCurrency("INR");
        order.setItems(List.of());
        return order;
    }

    private Payment payment(Order order, PaymentStatus status) {
        Payment payment = new Payment();
        payment.setPaymentId(77L);
        payment.setOrder(order);
        payment.setUser(order.getUser());
        payment.setAmount(order.getTotalAmount());
        payment.setCurrency("INR");
        payment.setStatus(status);
        return payment;
    }
}
