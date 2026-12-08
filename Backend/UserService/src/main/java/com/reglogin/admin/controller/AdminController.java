package com.reglogin.admin.controller;

import com.reglogin.admin.dto.AdminCustomerDetailDto;
import com.reglogin.admin.dto.AdminCustomerDto;
import com.reglogin.admin.dto.AdminOrderDto;
import com.reglogin.admin.dto.AdminPaymentDto;
import com.reglogin.admin.dto.AdminProductDto;
import com.reglogin.admin.dto.AdminProductRequest;
import com.reglogin.admin.dto.AvailabilityUpdateRequest;
import com.reglogin.admin.dto.StockUpdateRequest;
import com.reglogin.admin.service.AdminService;
import com.reglogin.admin.service.AdminUploadService;
import com.reglogin.order.dto.UpdateOrderStatusRequest;
import com.reglogin.review.dto.ReviewDto;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminController {
    private final AdminService adminService;
    private final AdminUploadService adminUploadService;

    public AdminController(AdminService adminService, AdminUploadService adminUploadService) {
        this.adminService = adminService;
        this.adminUploadService = adminUploadService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> dashboard() {
        return ResponseEntity.ok(adminService.dashboard());
    }

    @GetMapping("/products")
    public ResponseEntity<List<AdminProductDto>> products(
            @RequestParam(name = "missingPrice", defaultValue = "false") boolean missingPrice,
            @RequestParam(name = "category", required = false) String category,
            @RequestParam(name = "search", required = false) String search,
            @RequestParam(name = "outOfStock", defaultValue = "false") boolean outOfStock) {
        return ResponseEntity.ok(adminService.getProducts(missingPrice, category, search, outOfStock));
    }

    @GetMapping("/products/{pid}")
    public ResponseEntity<AdminProductDto> product(@PathVariable Long pid) {
        return ResponseEntity.ok(adminService.getProduct(pid));
    }

    @PostMapping("/products")
    public ResponseEntity<AdminProductDto> createProduct(@Valid @RequestBody AdminProductRequest request) {
        return ResponseEntity.ok(adminService.createProduct(request));
    }

    @PutMapping("/products/{pid}")
    public ResponseEntity<AdminProductDto> updateProduct(@PathVariable Long pid,
                                                         @Valid @RequestBody AdminProductRequest request) {
        return ResponseEntity.ok(adminService.updateProduct(pid, request));
    }

    @PatchMapping("/products/{pid}/stock")
    public ResponseEntity<AdminProductDto> updateStock(@PathVariable Long pid,
                                                       @Valid @RequestBody StockUpdateRequest request) {
        return ResponseEntity.ok(adminService.updateStock(pid, request.getStockQuantity()));
    }

    @PatchMapping("/products/{pid}/availability")
    public ResponseEntity<AdminProductDto> updateAvailability(@PathVariable Long pid,
                                                              @Valid @RequestBody AvailabilityUpdateRequest request) {
        return ResponseEntity.ok(adminService.updateAvailability(pid, request.getAvailable()));
    }

    @DeleteMapping("/products/{pid}")
    public ResponseEntity<Void> deleteProduct(@PathVariable Long pid) {
        adminService.deleteProduct(pid);
        return ResponseEntity.noContent().build();
    }

    /** Uploads one product image and returns the URL to store on the product. */
    @PostMapping(value = "/uploads/product-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, String>> uploadProductImage(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(adminUploadService.storeProductImage(file));
    }

    @GetMapping("/customers")
    public ResponseEntity<List<AdminCustomerDto>> customers(
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(adminService.getCustomers(search));
    }

    @GetMapping("/customers/{userId}")
    public ResponseEntity<AdminCustomerDetailDto> customer(@PathVariable Long userId) {
        return ResponseEntity.ok(adminService.getCustomer(userId));
    }

    @DeleteMapping("/customers/{userId}")
    public ResponseEntity<Void> deleteCustomer(@PathVariable Long userId) {
        adminService.deleteCustomer(userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/payments")
    public ResponseEntity<List<AdminPaymentDto>> payments(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(adminService.getPayments(status, search));
    }

    /** Read-only Razorpay signature check; never changes the payment status. */
    @PostMapping("/payments/{paymentId}/verify")
    public ResponseEntity<Map<String, Object>> verifyPayment(@PathVariable Long paymentId) {
        return ResponseEntity.ok(adminService.verifyPaymentSignature(paymentId));
    }

    @GetMapping("/orders")
    public ResponseEntity<List<AdminOrderDto>> orders(
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(adminService.getAllOrders(status, search));
    }

    @GetMapping("/orders/{orderId}")
    public ResponseEntity<AdminOrderDto> order(@PathVariable Long orderId) {
        return ResponseEntity.ok(adminService.getOrder(orderId));
    }

    @PutMapping("/orders/{orderId}/status")
    public ResponseEntity<AdminOrderDto> updateOrderStatus(@PathVariable Long orderId,
                                                           @Valid @RequestBody UpdateOrderStatusRequest req) {
        return ResponseEntity.ok(adminService.updateOrderStatus(orderId, req));
    }

    @GetMapping("/reviews")
    public ResponseEntity<List<ReviewDto>> reviews() {
        return ResponseEntity.ok(adminService.getAllReviews());
    }

    @DeleteMapping("/reviews/{reviewId}")
    public ResponseEntity<Void> deleteReview(@PathVariable Long reviewId) {
        adminService.deleteReview(reviewId);
        return ResponseEntity.noContent().build();
    }
}
