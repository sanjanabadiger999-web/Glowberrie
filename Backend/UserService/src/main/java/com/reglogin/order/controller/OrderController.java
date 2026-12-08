package com.reglogin.order.controller;

import com.reglogin.auth.security.AuthenticatedUser;
import com.reglogin.order.dto.CreateOrderRequest;
import com.reglogin.order.dto.OrderDto;
import com.reglogin.order.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Authenticated customer orders. Checkout always re-reads the live catalog
 * price and stock instead of trusting cart snapshots.
 */
@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<OrderDto> checkout(@Valid @RequestBody CreateOrderRequest request,
                                             Authentication authentication) {
        return ResponseEntity.ok(orderService.createOrder(userId(authentication), request));
    }

    @GetMapping
    public ResponseEntity<List<OrderDto>> myOrders(Authentication authentication) {
        return ResponseEntity.ok(orderService.getMyOrders(userId(authentication)));
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<OrderDto> order(@PathVariable Long orderId,
                                          Authentication authentication) {
        return ResponseEntity.ok(orderService.getOrder(userId(authentication), orderId));
    }

    /**
     * Customer cancellation of an unpaid order. Stock is restored server-side;
     * the request body is ignored so the client cannot choose how much stock
     * comes back.
     */
    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<OrderDto> cancel(@PathVariable Long orderId,
                                           Authentication authentication) {
        return ResponseEntity.ok(orderService.cancelOrder(userId(authentication), orderId));
    }

    private Long userId(Authentication authentication) {
        return ((AuthenticatedUser) authentication.getPrincipal()).userId();
    }
}
