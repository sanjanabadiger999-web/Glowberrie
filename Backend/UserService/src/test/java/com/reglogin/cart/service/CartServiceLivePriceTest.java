package com.reglogin.cart.service;

import com.reglogin.cart.dto.CartDto;
import com.reglogin.cart.entity.Cart;
import com.reglogin.cart.entity.CartItem;
import com.reglogin.cart.repository.CartItemRepository;
import com.reglogin.cart.repository.CartRepository;
import com.reglogin.product.service.ProductService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CartServiceLivePriceTest {

    @Mock private CartRepository cartRepository;
    @Mock private CartItemRepository cartItemRepository;
    @Mock private ProductService productService;

    private CartService cartService;

    @BeforeEach
    void setUp() {
        cartService = new CartService(cartRepository, cartItemRepository, productService);
    }

    @Test
    void cartTotalsUseLiveCatalogPriceWithoutRewritingCartRows() {
        Cart cart = cart();
        CartItem item = item(9L, new BigDecimal("10.00"), 2);

        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(10L)).thenReturn(List.of(item));
        when(productService.getCurrentPrice(9L)).thenReturn(new BigDecimal("12.50"));

        CartDto result = cartService.getCart(1L);

        assertEquals(2, result.getItemCount());
        assertEquals(new BigDecimal("12.50"), result.getItems().get(0).getUnitPrice());
        assertEquals(new BigDecimal("25.00"), result.getItems().get(0).getTotalPrice());
        assertEquals(new BigDecimal("25.00"), result.getTotalAmount());
        verify(cartItemRepository, never()).save(any(CartItem.class));
        verify(cartItemRepository, never()).delete(any(CartItem.class));
    }

    @Test
    void fallsBackToTheSnapshotWhenTheCatalogIsStillUnpriced() {
        Cart cart = cart();
        CartItem item = item(9L, new BigDecimal("8.00"), 3);

        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(10L)).thenReturn(List.of(item));
        when(productService.getCurrentPrice(9L)).thenReturn(null);

        CartDto result = cartService.getCart(1L);

        assertEquals(new BigDecimal("8.00"), result.getItems().get(0).getUnitPrice());
        assertEquals(new BigDecimal("24.00"), result.getTotalAmount());
    }

    @Test
    void keepsTheTotalNullWhenNeitherCatalogNorSnapshotHasAPrice() {
        Cart cart = cart();
        CartItem item = item(9L, null, 3);

        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCart_CartIdOrderByItemIdAsc(10L)).thenReturn(List.of(item));
        when(productService.getCurrentPrice(9L)).thenReturn(null);

        CartDto result = cartService.getCart(1L);

        assertEquals(3, result.getItemCount());
        assertNull(result.getItems().get(0).getUnitPrice());
        assertNull(result.getItems().get(0).getTotalPrice());
        assertNull(result.getTotalAmount());
    }

    private Cart cart() {
        Cart cart = new Cart();
        cart.setCartId(10L);
        cart.setUserId(1L);
        return cart;
    }

    private CartItem item(Long productId, BigDecimal snapshotPrice, int quantity) {
        CartItem item = new CartItem();
        item.setItemId(100L);
        item.setCart(cart());
        item.setProductId(productId);
        item.setProductName("Test Product");
        item.setCategory("Serums");
        item.setUnitPrice(snapshotPrice);
        item.setQuantity(quantity);
        return item;
    }
}
