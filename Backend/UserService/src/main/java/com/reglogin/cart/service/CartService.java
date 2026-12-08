package com.reglogin.cart.service;

import com.reglogin.cart.dto.AddCartItemRequest;
import com.reglogin.cart.dto.CartDto;
import com.reglogin.cart.dto.CartItemDto;
import com.reglogin.cart.entity.Cart;
import com.reglogin.cart.entity.CartItem;
import com.reglogin.cart.exception.CartItemNotFoundException;
import com.reglogin.cart.exception.CartItemValidationException;
import com.reglogin.cart.repository.CartItemRepository;
import com.reglogin.cart.repository.CartRepository;
import com.reglogin.product.entity.Product;
import com.reglogin.product.service.ProductService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Per-customer cart. Every operation is scoped to the authenticated user's
 * cart row (found by user id) - there is no shared/global cart.
 */
@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductService productService;

    public CartService(CartRepository cartRepository,
                       CartItemRepository cartItemRepository,
                       ProductService productService) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public CartDto getCart(Long userId) {
        Cart cart = cartRepository.findByUserId(userId).orElse(null);
        if (cart == null) {
            return emptyCart();
        }
        return toDto(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(cart.getCartId()));
    }

    /**
     * Add to cart. The product must exist in the catalog and must be in stock.
     * Display fields (name/category/image) and the unit price are read from the
     * catalog by the server - the client only chooses productId + quantity.
     * Adding the same product again increments the existing row
     * (unique cart_id + product_id) instead of duplicating the product.
     */
    @Transactional
    public CartDto addItem(Long userId, AddCartItemRequest request) {
        Product product = productService.requireProductEntity(request.getProductId());
        if (!product.isInStock()) {
            throw new CartItemValidationException("Product is out of stock: " + product.getPid());
        }

        Cart cart = getOrCreateCart(userId);
        Long cartId = cart.getCartId();

        CartItem item = cartItemRepository
                .findByCart_CartIdAndProductId(cartId, request.getProductId())
                .orElse(null);

        boolean isNewRow = (item == null);
        if (isNewRow) {
            item = new CartItem();
            item.setCart(cart);
            item.setProductId(product.getPid());
            item.setQuantity(0);
        }

        int newQuantity = item.getQuantity() + request.getQuantity();
        assertStock(product, newQuantity);
        item.setQuantity(newQuantity);

        // Snapshot from the catalog (also refreshes an existing cart row).
        item.setProductName(product.getProductName().trim());
        item.setCategory(blankToNull(product.getCategory()));
        item.setImageUrl(blankToNull(firstImageUrl(product)));
        item.setUnitPrice(product.getPrice());

        cartItemRepository.save(item);
        return toDto(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(cartId));
    }

    @Transactional
    public CartDto updateQuantity(Long userId, Long productId, int quantity) {
        Cart cart = requireCart(userId);

        CartItem item = cartItemRepository
                .findByCart_CartIdAndProductId(cart.getCartId(), productId)
                .orElseThrow(() -> new CartItemNotFoundException("Product is not in the cart: " + productId));

        Product product = productService.requireProductEntity(productId);
        assertStock(product, quantity);

        item.setQuantity(quantity);
        cartItemRepository.save(item);
        return toDto(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(cart.getCartId()));
    }

    @Transactional
    public CartDto removeItem(Long userId, Long productId) {
        Cart cart = requireCart(userId);

        CartItem item = cartItemRepository
                .findByCart_CartIdAndProductId(cart.getCartId(), productId)
                .orElseThrow(() -> new CartItemNotFoundException("Product is not in the cart: " + productId));

        cartItemRepository.delete(item);
        return toDto(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(cart.getCartId()));
    }

    @Transactional
    public CartDto clearCart(Long userId) {
        cartRepository.findByUserId(userId).ifPresent(cart ->
                cartItemRepository.deleteByCart_CartId(cart.getCartId()));
        return emptyCart();
    }

    /**
     * Cart badge count: the TOTAL ITEM QUANTITY (sum of quantities), so 3 units
     * of one product counts as 3, not 1. A customer without a cart row counts 0.
     */
    @Transactional(readOnly = true)
    public int countItems(Long userId) {
        if (!cartRepository.findByUserId(userId).isPresent()) {
            return 0;
        }
        return cartItemRepository.sumQuantityByUserId(userId);
    }

    private Cart getOrCreateCart(Long userId) {
        return cartRepository.findByUserId(userId).orElseGet(() -> {
            Cart cart = new Cart();
            cart.setUserId(userId);
            return cartRepository.save(cart);
        });
    }

    private Cart requireCart(Long userId) {
        return cartRepository.findByUserId(userId)
                .orElseThrow(() -> new CartItemNotFoundException("Cart is empty"));
    }

    /**
     * Rejects a quantity the catalog cannot satisfy. A product with no known
     * stock (stock_quantity IS NULL, as in the current catalog) is treated as
     * stocked rather than guessed at.
     */
    private void assertStock(Product product, int quantity) {
        Integer stock = product.getStockQuantity();
        if (stock != null && quantity > stock) {
            throw new CartItemValidationException(
                    "Only " + stock + " unit(s) of " + product.getProductName() + " are in stock");
        }
    }

    private String firstImageUrl(Product product) {
        if (product.getImages() == null) {
            return null;
        }
        return product.getImages().stream()
                .map(i -> i.getImageUrl())
                .filter(u -> u != null && !u.isBlank())
                .findFirst()
                .map(String::trim)
                .orElse(null);
    }

    private CartDto toDto(List<CartItem> items) {
        int itemCount = 0;
        BigDecimal totalAmount = BigDecimal.ZERO;
        boolean anyPriced = false;
        List<CartItemDto> dtos = new ArrayList<>(items.size());

        for (CartItem item : items) {
            itemCount += item.getQuantity();

            // Prefer the live catalog price so newly entered admin prices appear
            // immediately, even in carts created before prices existed. The
            // snapshot is only a fallback. No cart row is rewritten here.
            BigDecimal effectivePrice = productService.getCurrentPrice(item.getProductId());
            if (effectivePrice == null) {
                effectivePrice = item.getUnitPrice();
            }

            BigDecimal totalPrice = null;
            if (effectivePrice != null) {
                totalPrice = effectivePrice.multiply(BigDecimal.valueOf(item.getQuantity()));
                totalAmount = totalAmount.add(totalPrice);
                anyPriced = true;
            }

            dtos.add(new CartItemDto(
                    item.getProductId(),
                    item.getProductName(),
                    item.getCategory(),
                    item.getImageUrl(),
                    effectivePrice,
                    item.getQuantity(),
                    totalPrice));
        }

        // No price data anywhere in the cart -> totalAmount stays null, not 0.
        return new CartDto(dtos, itemCount, anyPriced ? totalAmount : null);
    }

    private CartDto emptyCart() {
        return new CartDto(List.of(), 0, null);
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}