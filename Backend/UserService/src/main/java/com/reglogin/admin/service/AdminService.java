package com.reglogin.admin.service;

import com.reglogin.admin.dto.AdminCustomerDetailDto;
import com.reglogin.admin.dto.AdminCustomerDto;
import com.reglogin.admin.dto.AdminOrderDto;
import com.reglogin.admin.dto.AdminPaymentDto;
import com.reglogin.admin.dto.AdminProductDto;
import com.reglogin.admin.dto.AdminProductRequest;
import com.reglogin.admin.exception.AdminValidationException;
import com.reglogin.auth.repository.UserRepository;
import com.reglogin.cart.repository.CartItemRepository;
import com.reglogin.order.dto.OrderItemDto;
import com.reglogin.order.dto.UpdateOrderStatusRequest;
import com.reglogin.order.entity.Order;
import com.reglogin.order.entity.OrderStatus;
import com.reglogin.order.repository.OrderItemRepository;
import com.reglogin.order.repository.OrderRepository;
import com.reglogin.order.service.OrderService;
import com.reglogin.payment.config.RazorpayConfig;
import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.entity.PaymentStatus;
import com.reglogin.payment.repository.PaymentRepository;
import com.reglogin.product.entity.Product;
import com.reglogin.product.entity.ProductImage;
import com.reglogin.product.exception.ProductNotFoundException;
import com.reglogin.product.repository.ProductImageRepository;
import com.reglogin.product.repository.ProductRepository;
import com.reglogin.review.dto.ReviewDto;
import com.reglogin.review.repository.ProductReviewRepository;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import com.razorpay.Utils;
import jakarta.persistence.EntityManager;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Admin operations. Catalog rows use repositories whose entities are qualified
 * with catalog = "ecommerce_db"; users, carts, orders, payments and reviews
 * stay in the default glowberrie schema.
 */
@Service
public class AdminService {

    // ecommerce_db.product_image has a UNIQUE key on pid, so each product has one image row.
    private static final int MAX_IMAGES = 1;

    private final ProductRepository productRepository;
    private final ProductImageRepository productImageRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final OrderRepository orderRepository;
    private final ProductReviewRepository productReviewRepository;
    private final CartItemRepository cartItemRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentRepository paymentRepository;
    private final RazorpayConfig razorpayConfig;
    private final EntityManager entityManager;

    public AdminService(ProductRepository productRepository,
                        ProductImageRepository productImageRepository,
                        UserRepository userRepository,
                        OrderService orderService,
                        OrderRepository orderRepository,
                        ProductReviewRepository productReviewRepository,
                        CartItemRepository cartItemRepository,
                        OrderItemRepository orderItemRepository,
                        PaymentRepository paymentRepository,
                        RazorpayConfig razorpayConfig,
                        EntityManager entityManager) {
        this.productRepository = productRepository;
        this.productImageRepository = productImageRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
        this.orderRepository = orderRepository;
        this.productReviewRepository = productReviewRepository;
        this.cartItemRepository = cartItemRepository;
        this.orderItemRepository = orderItemRepository;
        this.paymentRepository = paymentRepository;
        this.razorpayConfig = razorpayConfig;
        this.entityManager = entityManager;
    }

    /** All figures come from live tables - nothing is hardcoded or estimated. */
    @Transactional(readOnly = true)
    public Map<String, Object> dashboard() {
        Map<String, Object> stats = new LinkedHashMap<>();
        long customerCount = userRepository.countByRole(Role.CUSTOMER);
        BigDecimal revenue = paymentRepository.sumByStatus(PaymentStatus.CAPTURED);

        stats.put("totalProducts", productRepository.count());
        stats.put("totalCustomers", customerCount);
        stats.put("totalUsers", userRepository.count()); // kept for older admin clients
        stats.put("totalOrders", orderRepository.count());
        stats.put("pendingOrders", orderRepository.countByStatus(OrderStatus.PENDING));
        stats.put("totalRevenue", revenue == null ? BigDecimal.ZERO : revenue);
        stats.put("paymentsCaptured", paymentRepository.countByStatus(PaymentStatus.CAPTURED));
        stats.put("paymentsPending", paymentRepository.countByStatus(PaymentStatus.PENDING));
        stats.put("paymentsFailed", paymentRepository.countByStatus(PaymentStatus.FAILED));
        stats.put("totalReviews", productReviewRepository.count());
        stats.put("productsWithPrice", productRepository.countPriced());
        stats.put("productsMissingPrice", productRepository.countMissingPrice());
        stats.put("activeOffers", productRepository.countActiveOffers());
        stats.put("outOfStock", productRepository.countOutOfStock());
        stats.put("lowStock", productRepository.countLowStock());
        stats.put("recentOrders", orderRepository.findTop5ByOrderByCreatedAtDesc()
                .stream()
                .map(this::toAdminOrderDto)
                .toList());
        return stats;
    }

    @Transactional(readOnly = true)
    public List<AdminProductDto> getAllProducts(boolean missingPriceOnly) {
        List<Product> products = missingPriceOnly
                ? productRepository.findMissingPriceWithImages()
                : productRepository.findAllWithImages();
        return products.stream().map(AdminProductDto::new).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminProductDto> getProducts(boolean missingPriceOnly, String category,
                                             String search, boolean outOfStockOnly) {
        List<Product> products = missingPriceOnly
                ? productRepository.findMissingPriceWithImages()
                : productRepository.findAllWithImages();
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        String categoryFilter = category == null ? "" : category.trim().toLowerCase(Locale.ROOT);

        return products.stream()
                .filter(p -> categoryFilter.isEmpty()
                        || (p.getCategory() != null
                            && p.getCategory().toLowerCase(Locale.ROOT).equals(categoryFilter)))
                .filter(p -> query.isEmpty()
                        || (p.getProductName() != null
                            && p.getProductName().toLowerCase(Locale.ROOT).contains(query)))
                .filter(p -> !outOfStockOnly || (Boolean.FALSE.equals(p.getAvailable())
                        || (p.getStockQuantity() != null && p.getStockQuantity() <= 0)))
                .map(AdminProductDto::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminProductDto getProduct(Long pid) {
        return productRepository.findWithImagesById(pid)
                .map(AdminProductDto::new)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
    }

    @Transactional
    public AdminProductDto createProduct(AdminProductRequest request) {
        List<String> imageUrls = validateRequest(request);

        Long nextId = productRepository.findNextProductId();
        if (nextId == null || nextId <= 0) {
            throw new AdminValidationException("Could not allocate a product id");
        }

        Product product = new Product();
        product.setPid(nextId);
        applyFields(product, request, true);
        Product saved = productRepository.save(product);

        syncImages(saved, imageUrls);
        return reload(saved.getPid());
    }

    @Transactional
    public AdminProductDto updateProduct(Long pid, AdminProductRequest request) {
        Product product = productRepository.findWithImagesById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));

        List<String> imageUrls = validateRequest(request);
        applyFields(product, request, false);
        Product saved = productRepository.save(product);

        // Omitting image fields keeps existing images. An explicit empty list
        // removes all images; a shorter list removes only the omitted URLs.
        if (hasImagePayload(request)) {
            syncImages(saved, imageUrls);
        }
        return reload(saved.getPid());
    }

    @Transactional
    public AdminProductDto updateStock(Long pid, Integer stockQuantity) {
        if (stockQuantity == null || stockQuantity < 0) {
            throw new AdminValidationException("Stock quantity cannot be negative");
        }
        Product product = productRepository.findById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
        product.setStockQuantity(stockQuantity);
        return reload(productRepository.save(product).getPid());
    }

    @Transactional
    public AdminProductDto updateAvailability(Long pid, Boolean available) {
        if (available == null) {
            throw new AdminValidationException("Available must be true or false");
        }
        Product product = productRepository.findById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
        product.setAvailable(available);
        return reload(productRepository.save(product).getPid());
    }

    @Transactional
    public void deleteProduct(Long pid) {
        Product product = productRepository.findById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));

        if (cartItemRepository.existsByProductId(pid)) {
            throw new AdminValidationException(
                    "Cannot delete a product that is in a customer cart. Set it unavailable instead.");
        }
        if (pid <= Integer.MAX_VALUE && orderItemRepository.existsByProductId(pid.intValue())) {
            throw new AdminValidationException(
                    "Cannot delete a product that appears in order history. Set it unavailable instead.");
        }

        productImageRepository.deleteAll(productImageRepository.findByProduct_PidOrderByIdAsc(pid));
        productRepository.delete(product);
    }

    @Transactional(readOnly = true)
    public List<AdminCustomerDto> getCustomers(String search) {
        Map<Long, CustomerStats> statsByUser = customerStats();

        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return userRepository.findAll().stream()
                .filter(user -> user.getRole() == Role.CUSTOMER)
                .filter(user -> query.isEmpty() || matchesCustomerSearch(user, query))
                .sorted(Comparator.comparing(User::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(user -> toCustomerDto(user, statsByUser.get(user.getUserId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminCustomerDetailDto getCustomer(Long userId) {
        User user = userRepository.findById(userId)
                .filter(candidate -> candidate.getRole() == Role.CUSTOMER)
                .orElseThrow(() -> new AdminValidationException("Customer not found: " + userId));

        List<Order> orders = orderRepository.findByUserOrderByCreatedAtDesc(user);
        CustomerStats stats = new CustomerStats();
        stats.orderCount = orders.size();
        for (Order order : orders) {
            if (order.getCreatedAt() != null
                    && (stats.lastOrderAt == null || order.getCreatedAt().isAfter(stats.lastOrderAt))) {
                stats.lastOrderAt = order.getCreatedAt();
            }
        }
        for (Payment payment : paymentRepository.findAll()) {
            if (payment.getUser() != null
                    && userId.equals(payment.getUser().getUserId())
                    && payment.getStatus() == PaymentStatus.CAPTURED) {
                stats.capturedPaymentCount++;
                if (payment.getAmount() != null) {
                    stats.totalSpent = stats.totalSpent.add(payment.getAmount());
                }
            }
        }

        List<AdminOrderDto> orderDtos = orders.stream().map(this::toAdminOrderDto).toList();
        return new AdminCustomerDetailDto(toCustomerDto(user, stats), orderDtos);
    }

    /**
     * Deletes a customer only when there is no financial history. Orders and
     * payments are protected by ON DELETE RESTRICT, and losing them silently
     * would be unacceptable, so the admin is asked to keep such accounts.
     */
    @Transactional
    public void deleteCustomer(Long userId) {
        User user = userRepository.findById(userId)
                .filter(candidate -> candidate.getRole() == Role.CUSTOMER)
                .orElseThrow(() -> new AdminValidationException("Customer not found: " + userId));

        if (!orderRepository.findByUserOrderByCreatedAtDesc(user).isEmpty()) {
            throw new AdminValidationException(
                    "This customer has order history and cannot be deleted. Keep the account to preserve orders.");
        }
        if (paymentRepository.existsByUser_UserId(userId)) {
            throw new AdminValidationException(
                    "This customer has payment records and cannot be deleted.");
        }
        // Cart, reviews and refresh tokens cascade; the profile itself is removed.
        userRepository.delete(user);
    }

    @Transactional(readOnly = true)
    public List<AdminPaymentDto> getPayments(String status, String search) {
        PaymentStatus statusFilter = parsePaymentStatusFilter(status);
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        return paymentRepository.findAll().stream()
                .filter(payment -> statusFilter == null || payment.getStatus() == statusFilter)
                .filter(payment -> matchesPaymentSearch(payment, query))
                .sorted(Comparator.comparing(Payment::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toAdminPaymentDto)
                .toList();
    }

    /**
     * Recomputes the Razorpay HMAC from the stored identifiers and signature.
     * Read-only: the admin console can verify a record but can never mutate a
     * payment status by hand.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> verifyPaymentSignature(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new AdminValidationException("Payment not found: " + paymentId));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("paymentId", payment.getPaymentId());
        result.put("orderId", payment.getOrder() == null ? null : payment.getOrder().getOrderId());
        result.put("status", payment.getStatus() == null ? null : payment.getStatus().name());

        if (isBlank(payment.getRazorpaySignature())
                || isBlank(payment.getRazorpayOrderId())
                || isBlank(payment.getRazorpayPaymentId())) {
            result.put("verified", false);
            result.put("message", "No stored Razorpay signature to verify for this payment.");
            return result;
        }
        String secret = razorpayConfig == null ? null : razorpayConfig.getKeySecret();
        if (isBlank(secret)) {
            result.put("verified", false);
            result.put("message", "Razorpay secret is not configured on this server.");
            return result;
        }
        try {
            boolean verified = Utils.verifyPaymentSignature(signaturePayload(payment), secret);
            result.put("verified", verified);
            result.put("message", verified
                    ? "Signature matches the configured Razorpay secret."
                    : "Signature does not match the configured Razorpay secret.");
        } catch (Exception ex) {
            result.put("verified", false);
            result.put("message", "Signature verification could not be completed.");
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<AdminOrderDto> getAllOrders(String status, String search) {
        OrderStatus statusFilter = parseStatusFilter(status);
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        return orderRepository.findAll().stream()
                .filter(order -> statusFilter == null || order.getStatus() == statusFilter)
                .filter(order -> matchesOrderSearch(order, query))
                .sorted(Comparator.comparing(Order::getCreatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toAdminOrderDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminOrderDto getOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new com.reglogin.order.exception.OrderValidationException(
                        "Order not found: " + orderId));
        return toAdminOrderDto(order);
    }

    @Transactional
    public AdminOrderDto updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        orderService.updateStatus(orderId, request);
        Order updated = orderRepository.findById(orderId)
                .orElseThrow(() -> new com.reglogin.order.exception.OrderValidationException(
                        "Order not found: " + orderId));
        return toAdminOrderDto(updated);
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getAllReviews() {
        return productReviewRepository.findAll().stream().map(ReviewDto::from).toList();
    }

    @Transactional
    public void deleteReview(Long reviewId) {
        productReviewRepository.deleteById(reviewId);
    }

    /* --------------------------- helpers ---------------------------------- */

    private Map<Long, CustomerStats> customerStats() {
        Map<Long, CustomerStats> statsByUser = new HashMap<>();
        for (Order order : orderRepository.findAll()) {
            User user = order.getUser();
            if (user == null) {
                continue;
            }
            CustomerStats stats = statsByUser.computeIfAbsent(user.getUserId(), id -> new CustomerStats());
            stats.orderCount++;
            if (order.getCreatedAt() != null
                    && (stats.lastOrderAt == null || order.getCreatedAt().isAfter(stats.lastOrderAt))) {
                stats.lastOrderAt = order.getCreatedAt();
            }
        }
        for (Payment payment : paymentRepository.findAll()) {
            User user = payment.getUser();
            if (user == null) {
                continue;
            }
            CustomerStats stats = statsByUser.computeIfAbsent(user.getUserId(), id -> new CustomerStats());
            if (payment.getStatus() == PaymentStatus.CAPTURED) {
                stats.capturedPaymentCount++;
                if (payment.getAmount() != null) {
                    stats.totalSpent = stats.totalSpent.add(payment.getAmount());
                }
            }
        }
        return statsByUser;
    }

    private boolean matchesCustomerSearch(User user, String query) {
        return Stream.of(user.getUsername(), user.getEmail(), user.getPhone())
                .filter(value -> value != null && !value.isBlank())
                .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(query));
    }

    private AdminCustomerDto toCustomerDto(User user, CustomerStats stats) {
        CustomerStats actual = stats == null ? new CustomerStats() : stats;
        return new AdminCustomerDto(
                user.getUserId(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getRole() == null ? null : user.getRole().name(),
                actual.orderCount,
                actual.capturedPaymentCount,
                actual.totalSpent,
                actual.lastOrderAt,
                user.getCreatedAt());
    }

    private PaymentStatus parsePaymentStatusFilter(String status) {
        if (isBlank(status)) {
            return null;
        }
        try {
            return PaymentStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new AdminValidationException("Invalid payment status: " + status);
        }
    }

    private boolean matchesPaymentSearch(Payment payment, String query) {
        if (query.isEmpty()) {
            return true;
        }
        Order order = payment.getOrder();
        User user = payment.getUser();
        return Stream.of(
                        order == null ? null : order.getOrderNumber(),
                        user == null ? null : user.getUsername(),
                        user == null ? null : user.getEmail(),
                        payment.getRazorpayOrderId(),
                        payment.getRazorpayPaymentId(),
                        payment.getMethod(),
                        payment.getStatus() == null ? null : payment.getStatus().name())
                .filter(value -> value != null && !value.isBlank())
                .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(query));
    }

    private AdminPaymentDto toAdminPaymentDto(Payment payment) {
        Order order = payment.getOrder();
        User user = payment.getUser();
        boolean signaturePresent = !isBlank(payment.getRazorpaySignature());
        return new AdminPaymentDto(
                payment.getPaymentId(),
                order == null ? null : order.getOrderId(),
                order == null ? null : order.getOrderNumber(),
                order == null || order.getStatus() == null ? null : order.getStatus().name(),
                user == null ? null : user.getUserId(),
                user == null ? null : user.getUsername(),
                user == null ? null : user.getEmail(),
                payment.getAmount(),
                payment.getCurrency(),
                payment.getStatus() == null ? null : payment.getStatus().name(),
                payment.getMethod(),
                payment.getFailureReason(),
                payment.getRazorpayOrderId(),
                payment.getRazorpayPaymentId(),
                signaturePresent,
                signaturePresent ? verifyStoredSignature(payment) : null,
                payment.getCreatedAt(),
                payment.getUpdatedAt());
    }

    private Boolean verifyStoredSignature(Payment payment) {
        if (isBlank(payment.getRazorpaySignature())
                || isBlank(payment.getRazorpayOrderId())
                || isBlank(payment.getRazorpayPaymentId())) {
            return null;
        }
        String secret = razorpayConfig == null ? null : razorpayConfig.getKeySecret();
        if (isBlank(secret)) {
            return null;
        }
        try {
            return Utils.verifyPaymentSignature(signaturePayload(payment), secret);
        } catch (Exception ex) {
            return null;
        }
    }

    private JSONObject signaturePayload(Payment payment) {
        JSONObject options = new JSONObject();
        options.put("razorpay_order_id", payment.getRazorpayOrderId());
        options.put("razorpay_payment_id", payment.getRazorpayPaymentId());
        options.put("razorpay_signature", payment.getRazorpaySignature());
        return options;
    }

    private static final class CustomerStats {
        private long orderCount;
        private long capturedPaymentCount;
        private BigDecimal totalSpent = BigDecimal.ZERO;
        private LocalDateTime lastOrderAt;
    }

    private OrderStatus parseStatusFilter(String status) {
        if (status == null || status.isBlank()) {
            return null;
        }
        try {
            return OrderStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new AdminValidationException("Invalid order status: " + status);
        }
    }

    private boolean matchesOrderSearch(Order order, String query) {
        if (query.isEmpty()) {
            return true;
        }
        User customer = order.getUser();
        return java.util.stream.Stream.of(
                        order.getOrderNumber(),
                        order.getShippingName(),
                        order.getShippingPhone(),
                        customer == null ? null : customer.getUsername(),
                        customer == null ? null : customer.getEmail(),
                        customer == null ? null : customer.getPhone())
                .filter(value -> value != null && !value.isBlank())
                .anyMatch(value -> value.toLowerCase(Locale.ROOT).contains(query));
    }

    private AdminOrderDto toAdminOrderDto(Order order) {
        User customer = order.getUser();
        Payment payment = paymentRepository
                .findFirstByOrder_OrderIdOrderByCreatedAtDesc(order.getOrderId())
                .orElse(null);

        List<OrderItemDto> items = order.getItems() == null
                ? List.of()
                : order.getItems().stream()
                        .map(item -> new OrderItemDto(
                                item.getOrderItemId(),
                                item.getProductId(),
                                item.getProductName(),
                                item.getProductImageUrl(),
                                item.getUnitPrice(),
                                item.getQuantity(),
                                item.getSubtotal()))
                        .toList();

        return new AdminOrderDto(
                order.getOrderId(),
                order.getOrderNumber(),
                order.getStatus() == null ? null : order.getStatus().name(),
                customer == null ? null : customer.getUserId(),
                customer == null ? null : customer.getUsername(),
                customer == null ? null : customer.getEmail(),
                customer == null ? null : customer.getPhone(),
                order.getShippingName(),
                order.getShippingPhone(),
                order.getShippingAddress(),
                order.getNotes(),
                order.getSubtotal(),
                order.getShippingFee(),
                order.getTotalAmount(),
                order.getCurrency(),
                payment == null || payment.getStatus() == null ? null : payment.getStatus().name(),
                payment == null ? null : payment.getPaymentId(),
                payment == null ? null : payment.getMethod(),
                items,
                order.getCreatedAt(),
                order.getUpdatedAt());
    }

    private List<String> validateRequest(AdminProductRequest request) {
        if (request == null) {
            throw new AdminValidationException("Product body is required");
        }
        if (isBlank(request.getProductName())) {
            throw new AdminValidationException("Product name is required");
        }
        if (isBlank(request.getCategory())) {
            throw new AdminValidationException("Category is required");
        }
        if (request.getPrice() != null && request.getPrice().signum() <= 0) {
            throw new AdminValidationException("Price must be greater than zero");
        }
        if (request.getDiscountPrice() != null && request.getDiscountPrice().signum() <= 0) {
            throw new AdminValidationException("Discount price must be greater than zero");
        }
        if (request.getDiscountPrice() != null
                && (request.getPrice() == null
                    || request.getDiscountPrice().compareTo(request.getPrice()) > 0)) {
            throw new AdminValidationException(
                    "Price is required when a discount price is set, and discount price cannot exceed price");
        }
        if (request.getStockQuantity() != null && request.getStockQuantity() < 0) {
            throw new AdminValidationException("Stock quantity cannot be negative");
        }
        return normalizeImageUrls(request);
    }

    private void applyFields(Product product, AdminProductRequest request, boolean creating) {
        product.setProductName(trimToNull(request.getProductName()));
        product.setCategory(trimToNull(request.getCategory()));
        product.setBrand(trimToNull(request.getBrand()));
        product.setDescription(trimToNull(request.getDescription()));
        product.setBenefits(trimToNull(request.getBenefits()));
        product.setPrice(request.getPrice());
        product.setDiscountPrice(request.getDiscountPrice());
        product.setOfferText(trimToNull(request.getOfferText()));
        if (request.getRating() != null) {
            // 0 explicitly clears the display rating; a missing value leaves an
            // existing rating untouched (older admin clients never send it).
            product.setRating(request.getRating().signum() > 0 ? request.getRating() : null);
        }
        product.setStockQuantity(request.getStockQuantity());

        if (creating) {
            product.setAvailable(request.getAvailable() == null || Boolean.TRUE.equals(request.getAvailable()));
            // 0 is the real count for a brand-new product; no review is fabricated.
            product.setReviewCount(0);
        } else if (request.getAvailable() != null) {
            product.setAvailable(request.getAvailable());
        }
    }

    private boolean hasImagePayload(AdminProductRequest request) {
        return request.getImageUrls() != null || !isBlank(request.getImageUrl());
    }

    private List<String> normalizeImageUrls(AdminProductRequest request) {
        List<String> raw = new ArrayList<>();
        if (request.getImageUrls() != null) {
            raw.addAll(request.getImageUrls());
        }
        if (!isBlank(request.getImageUrl())) {
            raw.add(request.getImageUrl());
        }

        Set<String> normalized = new LinkedHashSet<>();
        for (String value : raw) {
            if (isBlank(value)) {
                continue;
            }
            String url = value.trim();
            if (url.length() > 2048) {
                throw new AdminValidationException("Image URL is too long");
            }
            if (!url.startsWith("http://") && !url.startsWith("https://")) {
                throw new AdminValidationException("Image URL must start with http:// or https://");
            }
            normalized.add(url);
        }
        if (normalized.size() > MAX_IMAGES) {
            throw new AdminValidationException("A product can have at most " + MAX_IMAGES + " image");
        }
        return List.copyOf(normalized);
    }

    /** Keeps unchanged image rows and only adds/removes what actually changed. */
    private void syncImages(Product product, List<String> desiredUrls) {
        List<ProductImage> existing = productImageRepository.findByProduct_PidOrderByIdAsc(product.getPid());
        Set<String> desired = new LinkedHashSet<>(desiredUrls);
        Set<String> keptUrls = new LinkedHashSet<>();
        boolean deleted = false;

        for (ProductImage image : existing) {
            String url = image.getImageUrl() == null ? null : image.getImageUrl().trim();
            if (url == null || !desired.contains(url)) {
                productImageRepository.delete(image);
                deleted = true;
            } else {
                keptUrls.add(url);
            }
        }
        if (deleted) {
            // pid is UNIQUE in the legacy catalog, so remove the old row before
            // inserting a replacement image for the same product.
            productImageRepository.flush();
        }

        Long nextImageId = null;
        for (String url : desired) {
            if (!keptUrls.contains(url)) {
                if (nextImageId == null) {
                    nextImageId = productImageRepository.findNextImageId();
                    if (nextImageId == null || nextImageId <= 0) {
                        throw new AdminValidationException("Could not allocate a product image id");
                    }
                }
                ProductImage image = new ProductImage();
                image.setId(nextImageId++);
                image.setProduct(product);
                image.setImageUrl(url);
                productImageRepository.save(image);
            }
        }
    }

    private AdminProductDto reload(Long pid) {
        // The product instance is already managed, so a re-query would return the
        // same stale images collection. Flush pending image rows and clear the
        // context so the DTO is built from the rows that are actually stored.
        entityManager.flush();
        entityManager.clear();
        return productRepository.findWithImagesById(pid)
                .map(AdminProductDto::new)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private String trimToNull(String value) {
        if (isBlank(value)) {
            return null;
        }
        return value.trim();
    }
}
