package com.reglogin.cart.controller;

import com.reglogin.auth.security.AuthenticatedUser;
import com.reglogin.cart.dto.AddCartItemRequest;
import com.reglogin.cart.dto.CartDto;
import com.reglogin.cart.dto.UpdateCartItemRequest;
import com.reglogin.cart.service.CartService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Authenticated customer cart. Every endpoint resolves the cart owner from the
 * JWT principal, so carts are strictly per-user.
 */
@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public CartDto getCart(Authentication authentication) {
        return cartService.getCart(userId(authentication));
    }

    /**
     * Cart badge count for the signed-in customer.
     * count = total item quantity (sum of quantities), not unique products.
     */
    @GetMapping("/count")
    public Map<String, Integer> count(Authentication authentication) {
        return Map.of("count", cartService.countItems(userId(authentication)));
    }

    @PostMapping
    public CartDto addItem(@Valid @RequestBody AddCartItemRequest request,
                           Authentication authentication) {
        return cartService.addItem(userId(authentication), request);
    }

    @PutMapping("/{productId}")
    public CartDto updateItem(@PathVariable Long productId,
                              @Valid @RequestBody UpdateCartItemRequest request,
                              Authentication authentication) {
        return cartService.updateQuantity(userId(authentication), productId, request.getQuantity());
    }

    @DeleteMapping("/{productId}")
    public CartDto removeItem(@PathVariable Long productId,
                              Authentication authentication) {
        return cartService.removeItem(userId(authentication), productId);
    }

    @DeleteMapping
    public CartDto clearCart(Authentication authentication) {
        return cartService.clearCart(userId(authentication));
    }

    private Long userId(Authentication authentication) {
        return ((AuthenticatedUser) authentication.getPrincipal()).userId();
    }
}