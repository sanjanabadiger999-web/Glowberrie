package com.reglogin.product.entity;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ProductEffectivePriceTest {

    @Test
    void usesTheDiscountPriceWhenItIsValid() {
        Product product = product("175.00", "149.00");
        assertEquals(new BigDecimal("149.00"), product.getEffectivePrice());
    }

    @Test
    void fallsBackToTheListPriceWithoutADiscount() {
        Product product = product("175.00", null);
        assertEquals(new BigDecimal("175.00"), product.getEffectivePrice());
    }

    @Test
    void ignoresANonPositiveDiscount() {
        Product product = product("175.00", "0.00");
        assertEquals(new BigDecimal("175.00"), product.getEffectivePrice());
    }

    @Test
    void ignoresADiscountAboveTheListPrice() {
        Product product = product("175.00", "199.00");
        assertEquals(new BigDecimal("175.00"), product.getEffectivePrice());
    }

    @Test
    void acceptsADiscountEqualToTheListPrice() {
        Product product = product("175.00", "175.00");
        assertEquals(new BigDecimal("175.00"), product.getEffectivePrice());
    }

    @Test
    void returnsNullWhenNoPriceWasEntered() {
        Product product = product(null, null);
        assertNull(product.getEffectivePrice());
    }

    private Product product(String price, String discountPrice) {
        Product product = new Product();
        product.setPrice(price == null ? null : new BigDecimal(price));
        product.setDiscountPrice(discountPrice == null ? null : new BigDecimal(discountPrice));
        return product;
    }
}
