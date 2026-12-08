package com.reglogin.order.service;

import com.reglogin.auth.repository.UserRepository;
import com.reglogin.cart.entity.Cart;
import com.reglogin.cart.entity.CartItem;
import com.reglogin.cart.repository.CartItemRepository;
import com.reglogin.cart.repository.CartRepository;
import com.reglogin.notification.service.NotificationService;
import com.reglogin.order.dto.CreateOrderRequest;
import com.reglogin.order.dto.OrderDto;
import com.reglogin.order.dto.OrderItemDto;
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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private static final Map<OrderStatus, EnumSet<OrderStatus>> ALLOWED_TRANSITIONS = allowedTransitions();

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final PaymentRepository paymentRepository;
    private final NotificationService notificationService;

    public OrderService(OrderRepository orderRepository,
                        CartRepository cartRepository,
                        CartItemRepository cartItemRepository,
                        UserRepository userRepository,
                        ProductRepository productRepository,
                        PaymentRepository paymentRepository,
                        NotificationService notificationService) {
        this.orderRepository = orderRepository;
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.paymentRepository = paymentRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public OrderDto createOrder(Long userId, CreateOrderRequest req) {
        // Lock the cart row for the whole checkout. A double-submitted checkout
        // waits here, then sees the now-empty cart instead of placing a second
        // order and reserving the stock twice.
        // A customer who has never added an item has no cart row yet. Treat that
        // exactly like an empty cart so checkout reports a normal 400 instead of
        // an internal-looking "Cart not found".
        Cart cart = cartRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new OrderValidationException("Cart is empty"));
        // Lock the lines as well: a plain read would reuse this transaction's
        // REPEATABLE READ snapshot and could return rows another checkout has
        // already deleted while we waited for the cart lock.
        List<CartItem> cartItems = cartItemRepository
                .findByCart_CartIdOrderByItemIdAscForUpdate(cart.getCartId());
        if (cartItems == null || cartItems.isEmpty()) {
            throw new OrderValidationException("Cart is empty");
        }

        // Load the user only after the locks are held. An earlier consistent
        // read would freeze a snapshot before the wait and reintroduce the
        // stale-cart problem above.
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new OrderValidationException("User not found"));
        PaymentMethod paymentMethod = parsePaymentMethod(req.getPaymentMethod());

        Order order = new Order();
        order.setUser(user);
        order.setOrderNumber("GB-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT));
        // COD needs no online confirmation: the order is confirmed as soon as
        // it is placed and the cash is collected on delivery.
        order.setStatus(paymentMethod == PaymentMethod.COD
                ? OrderStatus.CONFIRMED : OrderStatus.PENDING);
        order.setPaymentMethod(paymentMethod);
        order.setShippingName(req.getShippingName());
        order.setShippingPhone(req.getShippingPhone());
        order.setShippingAddress(req.getShippingAddress());
        order.setNotes(req.getNotes());
        order.setCurrency("INR");
        order.setShippingFee(BigDecimal.ZERO);

        BigDecimal subtotal = BigDecimal.ZERO;
        List<OrderItem> items = new ArrayList<>();
        List<Product> lockedProducts = new ArrayList<>();

        for (CartItem ci : cartItems) {
            // Pessimistic lock keeps two concurrent checkouts from overselling.
            Product p = productRepository.findForUpdate(ci.getProductId())
                    .orElseThrow(() -> new OrderValidationException(
                            "Product no longer exists: " + ci.getProductId()));

            if (!Boolean.TRUE.equals(p.getAvailable())) {
                throw new OrderValidationException(p.getProductName() + " is unavailable");
            }
            if (p.getPrice() == null || p.getPrice().signum() <= 0) {
                throw new OrderValidationException(
                        "Price is missing for " + p.getProductName()
                                + ". An administrator must set a price before checkout.");
            }
            BigDecimal price = p.getPrice();
            if (p.getDiscountPrice() != null) {
                if (p.getDiscountPrice().signum() <= 0
                        || p.getDiscountPrice().compareTo(price) > 0) {
                    throw new OrderValidationException(
                            "Invalid discount price for " + p.getProductName());
                }
            }
            price = p.getEffectivePrice();
            // A NULL stock level means the catalog does not track stock (the
            // current import), which Product.isInStock() and CartService also
            // treat as available rather than as zero.
            if (p.getStockQuantity() != null && p.getStockQuantity() < ci.getQuantity()) {
                throw new OrderValidationException(
                        "Insufficient stock for " + p.getProductName());
            }

            OrderItem oi = new OrderItem();
            oi.setOrder(order);
            oi.setProductId(p.getPid().intValue());
            oi.setProductName(p.getProductName());
            oi.setProductImageUrl(ci.getImageUrl());
            oi.setUnitPrice(price);
            oi.setQuantity(ci.getQuantity());
            oi.setSubtotal(price.multiply(BigDecimal.valueOf(ci.getQuantity())));
            items.add(oi);
            lockedProducts.add(p);
            subtotal = subtotal.add(oi.getSubtotal());
        }

        // Only reduce stock after every cart line passed validation. Untracked
        // stock (NULL) has nothing to decrement and stays NULL.
        for (int i = 0; i < lockedProducts.size(); i++) {
            Product product = lockedProducts.get(i);
            if (product.getStockQuantity() == null) {
                continue;
            }
            int remaining = product.getStockQuantity() - cartItems.get(i).getQuantity();
            product.setStockQuantity(remaining);
            if (remaining == 0) {
                product.setAvailable(false);
            }
            productRepository.save(product);
        }

        order.setSubtotal(subtotal);
        order.setTotalAmount(subtotal.add(order.getShippingFee()));
        order.setItems(items);
        order = orderRepository.save(order);
        cartItemRepository.deleteAll(cartItems);

        if (paymentMethod == PaymentMethod.COD) {
            // Keep COD in the same payment ledger as online payments so order
            // status, admin filters and customer emails stay consistent. There
            // is deliberately no Razorpay order id on this row.
            Payment payment = new Payment();
            payment.setOrder(order);
            payment.setUser(user);
            payment.setAmount(order.getTotalAmount());
            payment.setCurrency(order.getCurrency());
            payment.setStatus(PaymentStatus.PENDING);
            payment.setMethod(PaymentMethod.COD.name());
            paymentRepository.save(payment);
        }

        // Fire-and-forget: the order is committed even if SMTP is unavailable.
        notificationService.orderPlaced(order);
        return toDto(order);
    }

    /**
     * Read-only transactions keep the Hibernate session open while the lazy
     * order items are mapped into the DTO. Without this the first read of an
     * order with items fails with LazyInitializationException.
     */
    @Transactional(readOnly = true)
    public List<OrderDto> getMyOrders(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new OrderValidationException("User not found"));
        return orderRepository.findByUserOrderByCreatedAtDesc(user).stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public OrderDto getOrder(Long userId, Long orderId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new OrderValidationException("User not found"));
        Order o = orderRepository.findById(orderId)
                .orElseThrow(() -> new OrderValidationException("Order not found"));
        assertOwner(o, userId);
        return toDto(o);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getAllOrders() {
        return orderRepository.findAll().stream().map(this::toDto).collect(Collectors.toList());
    }

    /**
     * Customer-initiated cancellation of an order that has not been paid yet.
     * Stock is restored for tracked products, pending payment attempts are
     * closed, and the customer is emailed. Paid orders are deliberately refused:
     * refunds are an explicit admin action, never an invented automatic one.
     */
    @Transactional
    public OrderDto cancelOrder(Long userId, Long orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new OrderValidationException("Order not found"));
        assertOwner(order, userId);

        OrderStatus current = order.getStatus();
        if (current == OrderStatus.CANCELLED) {
            return toDto(order);
        }
        if (current != OrderStatus.PENDING && current != OrderStatus.CONFIRMED) {
            throw new OrderValidationException(
                    "This order can no longer be cancelled online. Please contact support.");
        }

        Payment payment = latestPayment(orderId);
        if (payment != null && (payment.getStatus() == PaymentStatus.CAPTURED
                || payment.getStatus() == PaymentStatus.AUTHORIZED)) {
            throw new OrderValidationException(
                    "This order is already paid. Please contact support to cancel it.");
        }

        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);
        restoreStock(order);
        if (payment != null && payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.CANCELLED);
            payment.setFailureReason("Cancelled by customer");
            paymentRepository.save(payment);
        }
        notificationService.orderStatusChanged(order, current, OrderStatus.CANCELLED,
                "Cancelled by customer");
        return toDto(order);
    }

    /**
     * Called when the customer abandons or fails the Razorpay checkout. The
     * pending order is cancelled, stock is restored and the exact products are
     * put back into the cart so the purchase is not lost.
     *
     * <p>Idempotent: if the order is already cancelled nothing is restored a
     * second time. If a payment was actually captured or authorised this method
     * refuses to cancel - the money must never be silently ignored.</p>
     */
    @Transactional
    public OrderDto cancelAfterFailedPayment(Long userId, Long orderId, String reason) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new OrderValidationException("Order not found"));
        assertOwner(order, userId);

        if (order.getStatus() == OrderStatus.CANCELLED) {
            return toDto(order);
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new OrderValidationException(
                    "Only an order awaiting payment can be abandoned.");
        }

        Payment payment = latestPayment(orderId);
        if (payment != null && (payment.getStatus() == PaymentStatus.CAPTURED
                || payment.getStatus() == PaymentStatus.AUTHORIZED)) {
            throw new OrderValidationException(
                    "A payment for this order was received. Please check your orders.");
        }

        order.setStatus(OrderStatus.CANCELLED);
        orderRepository.save(order);
        restoreStock(order);
        if (payment != null && payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(reason == null || reason.isBlank()
                    ? "Payment cancelled by customer" : reason);
            paymentRepository.save(payment);
        }
        restoreCartItems(order);
        notificationService.orderStatusChanged(order, OrderStatus.PENDING, OrderStatus.CANCELLED,
                "Payment was not completed");
        return toDto(order);
    }

    @Transactional
    public OrderDto updateStatus(Long orderId, UpdateOrderStatusRequest req) {
        Order o = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new OrderValidationException("Order not found: " + orderId));

        OrderStatus current = o.getStatus();
        OrderStatus next = parseStatus(req.getStatus());
        if (!ALLOWED_TRANSITIONS.getOrDefault(current, EnumSet.noneOf(OrderStatus.class)).contains(next)) {
            throw new OrderValidationException(
                    "Cannot change order status from " + current + " to " + next);
        }
        o.setStatus(next);
        orderRepository.save(o);

        // Cash is actually collected on delivery. Until an administrator marks
        // the order DELIVERED the COD payment stays PENDING; afterwards it is
        // recorded as CAPTURED with method COD so reports stay truthful.
        if (next == OrderStatus.DELIVERED && o.getPaymentMethod() == PaymentMethod.COD) {
            Payment payment = latestPayment(orderId);
            if (payment != null && payment.getStatus() == PaymentStatus.PENDING) {
                payment.setStatus(PaymentStatus.CAPTURED);
                paymentRepository.save(payment);
            }
        }

        // A cancellation frees the reserved units, whether it comes from the
        // admin panel or the customer. Paid orders still need an explicit
        // refund, which this method never fakes.
        if (next == OrderStatus.CANCELLED) {
            restoreStock(o);
        }
        notificationService.orderStatusChanged(o, current, next);
        return toDto(o);
    }

    /* ------------------------------ helpers ------------------------------- */

    private void assertOwner(Order order, Long userId) {
        if (order.getUser() == null || !order.getUser().getUserId().equals(userId)) {
            // Same message as a missing order so ids cannot be enumerated.
            throw new OrderValidationException("Order not found");
        }
    }

    private Payment latestPayment(Long orderId) {
        return paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(orderId).orElse(null);
    }

    /**
     * Put reserved units back. Only tracked products (stock_quantity NOT NULL)
     * are touched: an untracked product has no number to restore and inventing
     * one would be fake inventory. A product that was marked unavailable when
     * its last unit sold becomes available again.
     */
    private void restoreStock(Order order) {
        if (order.getItems() == null) {
            return;
        }
        for (OrderItem item : order.getItems()) {
            if (item.getProductId() == null || item.getQuantity() == null) {
                continue;
            }
            Product product = productRepository.findForUpdate(item.getProductId().longValue())
                    .orElse(null);
            if (product == null || product.getStockQuantity() == null) {
                continue;
            }
            int restored = product.getStockQuantity() + item.getQuantity();
            product.setStockQuantity(restored);
            if (restored > 0 && !Boolean.TRUE.equals(product.getAvailable())) {
                product.setAvailable(true);
            }
            productRepository.save(product);
        }
    }

    /**
     * Re-add the order's products to the customer's cart after a failed or
     * abandoned payment. Existing rows are incremented rather than duplicated;
     * a tracked product never gets more units than are actually in stock.
     */
    private void restoreCartItems(Order order) {
        if (order.getItems() == null || order.getItems().isEmpty()) {
            return;
        }
        Long userId = order.getUser().getUserId();
        Cart cart = cartRepository.findByUserId(userId).orElseGet(() -> {
            Cart created = new Cart();
            created.setUserId(userId);
            return cartRepository.save(created);
        });

        for (OrderItem item : order.getItems()) {
            if (item.getProductId() == null || item.getQuantity() == null) {
                continue;
            }
            Long productId = item.getProductId().longValue();
            Product product = productRepository.findById(productId).orElse(null);
            Integer stock = product == null ? null : product.getStockQuantity();

            CartItem row = cartItemRepository
                    .findByCart_CartIdAndProductId(cart.getCartId(), productId)
                    .orElse(null);
            if (row == null) {
                row = new CartItem();
                row.setCart(cart);
                row.setProductId(productId);
                row.setProductName(item.getProductName());
                row.setImageUrl(item.getProductImageUrl());
                row.setUnitPrice(item.getUnitPrice());
                row.setQuantity(item.getQuantity());
            } else {
                int desired = row.getQuantity() + item.getQuantity();
                // Never reduce a row that already holds more than the current
                // stock; only stop the restored quantity from adding oversell.
                int ceiling = stock == null ? desired : Math.max(stock, row.getQuantity());
                row.setQuantity(Math.min(desired, ceiling));
            }
            if (row.getQuantity() > 0) {
                cartItemRepository.save(row);
            }
        }
        log.info("Restored {} item line(s) to the cart of user {} after an abandoned payment",
                order.getItems().size(), userId);
    }

    private PaymentMethod parsePaymentMethod(String value) {
        if (value == null || value.isBlank()) {
            return PaymentMethod.RAZORPAY;
        }
        try {
            return PaymentMethod.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new OrderValidationException("Invalid payment method: " + value);
        }
    }

    private OrderStatus parseStatus(String value) {
        if (value == null || value.isBlank()) {
            throw new OrderValidationException("Order status is required");
        }
        try {
            return OrderStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new OrderValidationException("Invalid order status: " + value);
        }
    }

    private static Map<OrderStatus, EnumSet<OrderStatus>> allowedTransitions() {
        Map<OrderStatus, EnumSet<OrderStatus>> map = new EnumMap<>(OrderStatus.class);
        map.put(OrderStatus.PENDING, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED));
        map.put(OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PROCESSING, OrderStatus.CANCELLED));
        map.put(OrderStatus.PROCESSING, EnumSet.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED));
        map.put(OrderStatus.SHIPPED, EnumSet.of(OrderStatus.DELIVERED));
        map.put(OrderStatus.DELIVERED, EnumSet.noneOf(OrderStatus.class));
        map.put(OrderStatus.CANCELLED, EnumSet.of(OrderStatus.REFUNDED));
        map.put(OrderStatus.REFUNDED, EnumSet.noneOf(OrderStatus.class));
        return map;
    }

    private OrderDto toDto(Order o) {
        List<OrderItemDto> items = o.getItems() == null ? Collections.emptyList()
                : o.getItems().stream()
                        .map(i -> new OrderItemDto(i.getOrderItemId(), i.getProductId(), i.getProductName(),
                                i.getProductImageUrl(), i.getUnitPrice(), i.getQuantity(), i.getSubtotal()))
                        .collect(Collectors.toList());
        String paymentStatus = o.getOrderId() == null ? null
                : paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(o.getOrderId())
                        .map(Payment::getStatus)
                        .map(Enum::name)
                        .orElse(null);
        return new OrderDto(o.getOrderId(), o.getOrderNumber(),
                o.getStatus() != null ? o.getStatus().name() : null, o.getSubtotal(), o.getShippingFee(),
                o.getTotalAmount(), o.getCurrency(), o.getShippingName(), o.getShippingPhone(),
                o.getShippingAddress(), o.getNotes(), items, o.getCreatedAt(), o.getUpdatedAt(),
                paymentStatus,
                o.getPaymentMethod() != null ? o.getPaymentMethod().name() : PaymentMethod.RAZORPAY.name());
    }
}
