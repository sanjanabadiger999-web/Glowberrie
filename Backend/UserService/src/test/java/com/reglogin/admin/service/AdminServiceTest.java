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
import com.reglogin.product.repository.ProductImageRepository;
import com.reglogin.product.repository.ProductRepository;
import com.reglogin.review.repository.ProductReviewRepository;
import jakarta.persistence.EntityManager;
import com.reglogin.user.entity.Role;
import com.reglogin.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock private ProductRepository productRepository;
    @Mock private ProductImageRepository productImageRepository;
    @Mock private UserRepository userRepository;
    @Mock private OrderService orderService;
    @Mock private OrderRepository orderRepository;
    @Mock private ProductReviewRepository productReviewRepository;
    @Mock private CartItemRepository cartItemRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private RazorpayConfig razorpayConfig;
    @Mock private EntityManager entityManager;

    private AdminService adminService;

    @BeforeEach
    void setUp() {
        adminService = new AdminService(
                productRepository,
                productImageRepository,
                userRepository,
                orderService,
                orderRepository,
                productReviewRepository,
                cartItemRepository,
                orderItemRepository,
                paymentRepository,
                razorpayConfig,
                entityManager);
    }

    @Test
    void dashboardReadsLiveCountsRevenueAndRecentOrders() {
        when(productRepository.count()).thenReturn(100L);
        when(userRepository.countByRole(Role.CUSTOMER)).thenReturn(11L);
        when(userRepository.count()).thenReturn(12L);
        when(orderRepository.count()).thenReturn(4L);
        when(orderRepository.countByStatus(OrderStatus.PENDING)).thenReturn(2L);
        when(productReviewRepository.count()).thenReturn(7L);
        when(productRepository.countPriced()).thenReturn(10L);
        when(productRepository.countMissingPrice()).thenReturn(90L);
        when(productRepository.countActiveOffers()).thenReturn(3L);
        when(productRepository.countOutOfStock()).thenReturn(6L);
        when(productRepository.countLowStock()).thenReturn(2L);
        when(paymentRepository.sumByStatus(PaymentStatus.CAPTURED)).thenReturn(new BigDecimal("1500.00"));
        when(paymentRepository.countByStatus(PaymentStatus.CAPTURED)).thenReturn(1L);
        when(paymentRepository.countByStatus(PaymentStatus.PENDING)).thenReturn(2L);
        when(paymentRepository.countByStatus(PaymentStatus.FAILED)).thenReturn(1L);
        when(orderRepository.findTop5ByOrderByCreatedAtDesc()).thenReturn(List.of(order(5L, "GB-RECENT")));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(5L)).thenReturn(Optional.empty());

        Map<String, Object> stats = adminService.dashboard();

        assertEquals(16, stats.size());
        assertEquals(100L, stats.get("totalProducts"));
        assertEquals(11L, stats.get("totalCustomers"));
        assertEquals(12L, stats.get("totalUsers"));
        assertEquals(4L, stats.get("totalOrders"));
        assertEquals(2L, stats.get("pendingOrders"));
        assertEquals(new BigDecimal("1500.00"), stats.get("totalRevenue"));
        assertEquals(1L, stats.get("paymentsCaptured"));
        assertEquals(2L, stats.get("paymentsPending"));
        assertEquals(1L, stats.get("paymentsFailed"));
        assertEquals(7L, stats.get("totalReviews"));
        assertEquals(10L, stats.get("productsWithPrice"));
        assertEquals(90L, stats.get("productsMissingPrice"));
        assertEquals(3L, stats.get("activeOffers"));
        assertEquals(6L, stats.get("outOfStock"));
        assertEquals(2L, stats.get("lowStock"));
        assertEquals(1, ((List<?>) stats.get("recentOrders")).size());
        assertEquals("GB-RECENT", ((AdminOrderDto) ((List<?>) stats.get("recentOrders")).get(0)).orderNumber());
    }

    @Test
    void missingPriceFilterReadsOnlyUnpricedProducts() {
        Product unpriced = product(1L, "Unpriced Serum");
        when(productRepository.findMissingPriceWithImages()).thenReturn(List.of(unpriced));

        List<AdminProductDto> products = adminService.getAllProducts(true);

        assertEquals(1, products.size());
        AdminProductDto dto = products.get(0);
        assertNull(dto.getPrice());
        assertTrue(dto.isMissingPrice());
        assertNull(dto.getRating());
        assertEquals(0, dto.getReviewCount());
        verify(productRepository, never()).findAllWithImages();
    }

    @Test
    void productFiltersSearchByNameAndCategoryAndOutOfStock() {
        Product serum = product(1L, "Unpriced Serum");
        Product cream = product(2L, "Hydrating Cream");
        cream.setCategory("Moisturizers");
        cream.setAvailable(false);
        when(productRepository.findAllWithImages()).thenReturn(List.of(serum, cream));

        List<AdminProductDto> byCategory = adminService.getProducts(false, "serums", "", false);
        List<AdminProductDto> bySearch = adminService.getProducts(false, "", "cream", false);
        List<AdminProductDto> outOfStock = adminService.getProducts(false, "", "", true);

        assertEquals(List.of(1L), byCategory.stream().map(AdminProductDto::getPid).toList());
        assertEquals(List.of(2L), bySearch.stream().map(AdminProductDto::getPid).toList());
        assertEquals(List.of(2L), outOfStock.stream().map(AdminProductDto::getPid).toList());
    }

    @Test
    void createProductKeepsPricesNullAndStartsWithZeroReviews() {
        AdminProductRequest request = request("New Cream");
        request.setStockQuantity(0);
        request.setAvailable(true);
        request.setImageUrls(List.of("https://cdn.example/new-cream.jpg"));

        when(productRepository.findNextProductId()).thenReturn(101L);
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productImageRepository.findByProduct_PidOrderByIdAsc(101L)).thenReturn(List.of());
        when(productImageRepository.findNextImageId()).thenReturn(50L);

        Product persisted = product(101L, "New Cream");
        persisted.setImages(List.of(image(1L, persisted, "https://cdn.example/new-cream.jpg")));
        when(productRepository.findWithImagesById(101L)).thenReturn(Optional.of(persisted));

        AdminProductDto result = adminService.createProduct(request);

        ArgumentCaptor<Product> productCaptor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository).save(productCaptor.capture());
        Product saved = productCaptor.getValue();
        assertEquals(101L, saved.getPid());
        assertNull(saved.getPrice());
        assertNull(saved.getDiscountPrice());
        assertEquals(0, saved.getReviewCount());
        assertEquals(0, saved.getStockQuantity());
        assertEquals(Boolean.TRUE, saved.getAvailable());

        assertEquals(List.of("https://cdn.example/new-cream.jpg"), result.getImageUrls());
        ArgumentCaptor<ProductImage> imageCaptor = ArgumentCaptor.forClass(ProductImage.class);
        verify(productImageRepository).save(imageCaptor.capture());
        assertEquals(50L, imageCaptor.getValue().getId());
        assertEquals("https://cdn.example/new-cream.jpg", imageCaptor.getValue().getImageUrl());
    }

    @Test
    void createProductRejectsZeroPrice() {
        AdminProductRequest request = request("Zero Price Serum");
        request.setPrice(BigDecimal.ZERO);

        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.createProduct(request));

        assertTrue(ex.getMessage().contains("greater than zero"));
        verify(productRepository, never()).save(any());
    }

    @Test
    void createProductRejectsDiscountAbovePrice() {
        AdminProductRequest request = request("Bad Discount Serum");
        request.setPrice(new BigDecimal("100.00"));
        request.setDiscountPrice(new BigDecimal("120.00"));

        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.createProduct(request));

        assertTrue(ex.getMessage().contains("cannot exceed"));
    }

    @Test
    void updateStockAndAvailabilityPersistRealValues() {
        Product product = product(8L, "Stock Serum");
        when(productRepository.findById(8L)).thenReturn(Optional.of(product));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productRepository.findWithImagesById(8L)).thenReturn(Optional.of(product));

        AdminProductDto stockResult = adminService.updateStock(8L, 12);
        AdminProductDto availabilityResult = adminService.updateAvailability(8L, false);

        assertEquals(12, stockResult.getStockQuantity());
        assertEquals(Boolean.FALSE, availabilityResult.getAvailable());
        verify(productRepository, org.mockito.Mockito.times(2)).save(any(Product.class));
    }

    @Test
    void rejectNegativeStock() {
        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.updateStock(8L, -1));
        assertTrue(ex.getMessage().contains("negative"));
    }

    @Test
    void updateKeepsUnchangedImageRow() {
        Product existing = product(7L, "Hydrating Serum");
        ProductImage keep = image(1L, existing, "https://cdn.example/a.jpg");

        AdminProductRequest request = request("Hydrating Serum");
        request.setImageUrls(List.of("https://cdn.example/a.jpg"));

        Product reloaded = product(7L, "Hydrating Serum");
        reloaded.setImages(List.of(keep));

        when(productRepository.findWithImagesById(7L))
                .thenReturn(Optional.of(existing), Optional.of(reloaded));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productImageRepository.findByProduct_PidOrderByIdAsc(7L)).thenReturn(List.of(keep));

        adminService.updateProduct(7L, request);

        verify(productImageRepository, never()).delete(any());
        verify(productImageRepository, never()).save(any());
    }

    @Test
    void updateReplacesChangedImageWithExplicitlyAssignedId() {
        Product existing = product(7L, "Hydrating Serum");
        ProductImage old = image(1L, existing, "https://cdn.example/a.jpg");

        AdminProductRequest request = request("Hydrating Serum");
        request.setImageUrls(List.of("https://cdn.example/c.jpg"));

        Product reloaded = product(7L, "Hydrating Serum");
        reloaded.setImages(List.of(image(51L, reloaded, "https://cdn.example/c.jpg")));

        when(productRepository.findWithImagesById(7L))
                .thenReturn(Optional.of(existing), Optional.of(reloaded));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productImageRepository.findByProduct_PidOrderByIdAsc(7L)).thenReturn(List.of(old));
        when(productImageRepository.findNextImageId()).thenReturn(51L);

        adminService.updateProduct(7L, request);

        verify(productImageRepository).delete(old);
        ArgumentCaptor<ProductImage> imageCaptor = ArgumentCaptor.forClass(ProductImage.class);
        verify(productImageRepository).save(imageCaptor.capture());
        assertEquals(51L, imageCaptor.getValue().getId());
        assertEquals("https://cdn.example/c.jpg", imageCaptor.getValue().getImageUrl());
    }

    @Test
    void orderFiltersAndDetailExposeCustomerPaymentAndItems() {
        User customer = customer();
        Order matching = order(11L, "GB-123");
        matching.setUser(customer);
        matching.setStatus(OrderStatus.CONFIRMED);
        com.reglogin.order.entity.OrderItem item = new com.reglogin.order.entity.OrderItem();
        item.setOrderItemId(21L);
        item.setProductId(1);
        item.setProductName("Test Serum");
        item.setUnitPrice(new BigDecimal("100.00"));
        item.setQuantity(1);
        item.setSubtotal(new BigDecimal("100.00"));
        matching.setItems(List.of(item));
        when(orderRepository.findAll()).thenReturn(List.of(matching));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(11L))
                .thenReturn(Optional.of(payment()));
        when(orderRepository.findById(11L)).thenReturn(Optional.of(matching));

        List<AdminOrderDto> confirmed = adminService.getAllOrders("confirmed", "ada");
        AdminOrderDto detail = adminService.getOrder(11L);

        assertEquals(1, confirmed.size());
        assertEquals("CONFIRMED", confirmed.get(0).status());
        assertEquals("ada@example.com", confirmed.get(0).customerEmail());
        assertEquals("CAPTURED", confirmed.get(0).paymentStatus());
        assertEquals(1, confirmed.get(0).items().size());
        assertEquals(detail.orderNumber(), "GB-123");
        assertEquals("ada", detail.customerName());
    }

    @Test
    void invalidOrderStatusFilterIsRejected() {
        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.getAllOrders("NOT_A_STATUS", ""));
        assertTrue(ex.getMessage().contains("Invalid order status"));
    }

    @Test
    void deleteIsBlockedWhenProductIsInACustomerCart() {
        Product product = product(3L, "Cart Product");
        when(productRepository.findById(3L)).thenReturn(Optional.of(product));
        when(cartItemRepository.existsByProductId(3L)).thenReturn(true);

        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.deleteProduct(3L));

        assertTrue(ex.getMessage().contains("cart"));
        verify(productRepository, never()).delete(any(Product.class));
        verify(productImageRepository, never()).deleteAll(any());
    }

    @Test
    void deleteIsBlockedWhenProductAppearsInOrderHistory() {
        Product product = product(3L, "Ordered Product");
        when(productRepository.findById(3L)).thenReturn(Optional.of(product));
        when(cartItemRepository.existsByProductId(3L)).thenReturn(false);
        when(orderItemRepository.existsByProductId(3)).thenReturn(true);

        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.deleteProduct(3L));

        assertTrue(ex.getMessage().contains("order history"));
        verify(productRepository, never()).delete(any(Product.class));
    }

    @Test
    void deleteRemovesOnlyTheTargetsImageRowsWhenItIsSafe() {
        Product product = product(3L, "Retired Product");
        List<ProductImage> images = List.of(
                image(11L, product, "https://cdn.example/one.jpg"),
                image(12L, product, "https://cdn.example/two.jpg"));

        when(productRepository.findById(3L)).thenReturn(Optional.of(product));
        when(cartItemRepository.existsByProductId(3L)).thenReturn(false);
        when(orderItemRepository.existsByProductId(3)).thenReturn(false);
        when(productImageRepository.findByProduct_PidOrderByIdAsc(3L)).thenReturn(images);

        adminService.deleteProduct(3L);

        verify(productImageRepository).deleteAll(images);
        verify(productRepository).delete(product);
    }

    @Test
    void customerListUsesRealOrdersAndCapturedPaymentsAndHidesCredentials() {
        User ada = customer();
        Order order = order(11L, "GB-123");
        order.setUser(ada);
        Payment payment = payment();
        payment.setUser(ada);
        payment.setAmount(new BigDecimal("250.00"));
        when(userRepository.findAll()).thenReturn(List.of(ada));
        when(orderRepository.findAll()).thenReturn(List.of(order));
        when(paymentRepository.findAll()).thenReturn(List.of(payment));

        List<AdminCustomerDto> byUsername = adminService.getCustomers("ada");
        List<AdminCustomerDto> byEmail = adminService.getCustomers("ada@example.com");
        List<AdminCustomerDto> byPhone = adminService.getCustomers("98765");

        assertEquals(1, byUsername.size());
        assertEquals(1, byEmail.size());
        assertEquals(1, byPhone.size());
        AdminCustomerDto dto = byUsername.get(0);
        assertEquals(4L, dto.userId());
        assertEquals("CUSTOMER", dto.role());
        assertEquals(1, dto.orderCount());
        assertEquals(1, dto.capturedPaymentCount());
        assertEquals(new BigDecimal("250.00"), dto.totalSpent());
    }

    @Test
    void customerDetailReturnsRealOrderHistory() {
        User ada = customer();
        Order order = order(11L, "GB-123");
        order.setUser(ada);
        Payment payment = payment();
        payment.setUser(ada);
        payment.setAmount(new BigDecimal("250.00"));
        when(userRepository.findById(4L)).thenReturn(Optional.of(ada));
        when(orderRepository.findByUserOrderByCreatedAtDesc(ada)).thenReturn(List.of(order));
        when(paymentRepository.findAll()).thenReturn(List.of(payment));
        when(paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(11L))
                .thenReturn(Optional.of(payment));

        AdminCustomerDetailDto detail = adminService.getCustomer(4L);

        assertEquals(1, detail.orders().size());
        assertEquals("GB-123", detail.orders().get(0).orderNumber());
        assertEquals(1, detail.customer().orderCount());
        assertEquals(new BigDecimal("250.00"), detail.customer().totalSpent());
    }

    @Test
    void deleteCustomerIsBlockedWhenOrderHistoryExists() {
        User ada = customer();
        when(userRepository.findById(4L)).thenReturn(Optional.of(ada));
        when(orderRepository.findByUserOrderByCreatedAtDesc(ada))
                .thenReturn(List.of(order(11L, "GB-123")));

        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.deleteCustomer(4L));

        assertTrue(ex.getMessage().contains("order history"));
        verify(userRepository, never()).delete(any(User.class));
    }

    @Test
    void deleteCustomerRemovesAccountWithNoFinancialHistory() {
        User ada = customer();
        when(userRepository.findById(4L)).thenReturn(Optional.of(ada));
        when(orderRepository.findByUserOrderByCreatedAtDesc(ada)).thenReturn(List.of());
        when(paymentRepository.existsByUser_UserId(4L)).thenReturn(false);

        adminService.deleteCustomer(4L);

        verify(userRepository).delete(ada);
    }

    @Test
    void paymentListShowsRealRecordsWithoutReturningTheSignatureValue() {
        User ada = customer();
        Order order = order(11L, "GB-123");
        order.setUser(ada);
        Payment payment = payment();
        payment.setUser(ada);
        payment.setOrder(order);
        payment.setAmount(new BigDecimal("250.00"));
        payment.setRazorpayOrderId("order_test_1");
        payment.setRazorpayPaymentId("pay_test_1");
        payment.setRazorpaySignature("deadbeef");
        when(paymentRepository.findAll()).thenReturn(List.of(payment));
        when(razorpayConfig.getKeySecret()).thenReturn("test_secret");

        List<AdminPaymentDto> captured = adminService.getPayments("captured", "ada");

        assertEquals(1, captured.size());
        AdminPaymentDto dto = captured.get(0);
        assertEquals("CAPTURED", dto.status());
        assertEquals("GB-123", dto.orderNumber());
        assertEquals("ada@example.com", dto.customerEmail());
        assertEquals("pay_test_1", dto.razorpayPaymentId());
        assertTrue(dto.signaturePresent());
        assertEquals(Boolean.FALSE, dto.signatureVerified());
    }

    @Test
    void invalidPaymentStatusFilterIsRejected() {
        AdminValidationException ex = assertThrows(
                AdminValidationException.class,
                () -> adminService.getPayments("NOT_A_STATUS", ""));
        assertTrue(ex.getMessage().contains("Invalid payment status"));
    }

    @Test
    void verifyPaymentSignatureReportsMissingSignatureWithoutChangingStatus() {
        Payment payment = payment();
        when(paymentRepository.findById(9L)).thenReturn(Optional.of(payment));

        Map<String, Object> result = adminService.verifyPaymentSignature(9L);

        assertEquals(false, result.get("verified"));
        assertTrue(String.valueOf(result.get("message")).contains("No stored"));
        assertEquals("CAPTURED", result.get("status"));
    }

    @Test
    void productRatingIsStoredAndZeroClearsIt() {
        AdminProductRequest create = request("Rated Serum");
        create.setRating(new BigDecimal("4.5"));
        when(productRepository.findNextProductId()).thenReturn(101L);
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(productImageRepository.findByProduct_PidOrderByIdAsc(101L)).thenReturn(List.of());
        when(productRepository.findWithImagesById(101L))
                .thenReturn(Optional.of(product(101L, "Rated Serum")));

        adminService.createProduct(create);

        ArgumentCaptor<Product> captor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository).save(captor.capture());
        assertEquals(new BigDecimal("4.5"), captor.getValue().getRating());

        Product existing = product(7L, "Rated Serum");
        existing.setRating(new BigDecimal("4.5"));
        AdminProductRequest clear = request("Rated Serum");
        clear.setRating(BigDecimal.ZERO);
        when(productRepository.findWithImagesById(7L))
                .thenReturn(Optional.of(existing), Optional.of(existing));

        adminService.updateProduct(7L, clear);

        assertNull(existing.getRating());
    }

    @Test
    void omittedRatingKeepsTheExistingValue() {
        Product existing = product(7L, "Rated Serum");
        existing.setRating(new BigDecimal("4.5"));
        when(productRepository.findWithImagesById(7L))
                .thenReturn(Optional.of(existing), Optional.of(existing));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));

        adminService.updateProduct(7L, request("Rated Serum"));

        assertEquals(new BigDecimal("4.5"), existing.getRating());
    }

    private AdminProductRequest request(String name) {
        AdminProductRequest request = new AdminProductRequest();
        request.setProductName(name);
        request.setCategory("Serums");
        return request;
    }

    private Product product(Long pid, String name) {
        Product product = new Product();
        product.setPid(pid);
        product.setProductName(name);
        product.setCategory("Serums");
        product.setRating(null);
        product.setReviewCount(0);
        product.setAvailable(true);
        product.setStockQuantity(10);
        product.setImages(new ArrayList<>());
        return product;
    }

    private ProductImage image(Long id, Product product, String url) {
        ProductImage image = new ProductImage();
        image.setId(id);
        image.setProduct(product);
        image.setImageUrl(url);
        return image;
    }

    private User customer() {
        User user = new User();
        user.setUserId(4L);
        user.setUsername("ada");
        user.setEmail("ada@example.com");
        user.setPhone("9876543210");
        user.setRole(Role.CUSTOMER);
        return user;
    }

    private Order order(Long id, String number) {
        Order order = new Order();
        order.setOrderId(id);
        order.setOrderNumber(number);
        order.setStatus(OrderStatus.PENDING);
        order.setSubtotal(new BigDecimal("100.00"));
        order.setShippingFee(BigDecimal.ZERO);
        order.setTotalAmount(new BigDecimal("100.00"));
        order.setCurrency("INR");
        order.setItems(List.of());
        return order;
    }

    private Payment payment() {
        Payment payment = new Payment();
        payment.setPaymentId(9L);
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setMethod("upi");
        return payment;
    }
}
