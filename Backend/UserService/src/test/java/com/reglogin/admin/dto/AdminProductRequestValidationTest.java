package com.reglogin.admin.dto;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AdminProductRequestValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        if (factory != null) {
            factory.close();
        }
    }

    @Test
    void acceptsAProductWithNoPrice() {
        assertTrue(validator.validate(validRequest()).isEmpty());
    }

    @Test
    void rejectsDiscountWithoutARegularPrice() {
        AdminProductRequest request = validRequest();
        request.setDiscountPrice(new BigDecimal("9.00"));

        Set<ConstraintViolation<AdminProductRequest>> violations = validator.validate(request);

        assertTrue(violations.stream()
                .anyMatch(v -> v.getMessage().contains("Price is required")),
                "A discount must never create an implicit regular price");
    }

    @Test
    void rejectsDiscountAboveRegularPrice() {
        AdminProductRequest request = validRequest();
        request.setPrice(new BigDecimal("100.00"));
        request.setDiscountPrice(new BigDecimal("120.00"));

        Set<ConstraintViolation<AdminProductRequest>> violations = validator.validate(request);

        assertTrue(violations.stream()
                .anyMatch(v -> v.getMessage().contains("cannot exceed price")));
    }

    @Test
    void rejectsNegativePrice() {
        AdminProductRequest request = validRequest();
        request.setPrice(new BigDecimal("-1.00"));

        Set<ConstraintViolation<AdminProductRequest>> violations = validator.validate(request);

        assertTrue(violations.stream()
                .anyMatch(v -> v.getMessage().contains("greater than zero")));
    }

    @Test
    void rejectsBlankNameAndCategory() {
        AdminProductRequest request = new AdminProductRequest();
        request.setProductName("   ");
        request.setCategory("");

        Set<ConstraintViolation<AdminProductRequest>> violations = validator.validate(request);

        assertTrue(violations.stream().anyMatch(v -> v.getMessage().contains("Product name is required")));
        assertTrue(violations.stream().anyMatch(v -> v.getMessage().contains("Category is required")));
    }

    @Test
    void rejectsNonHttpImageUrls() {
        AdminProductRequest request = validRequest();
        request.setImageUrls(List.of("ftp://cdn.example/image.jpg"));

        Set<ConstraintViolation<AdminProductRequest>> violations = validator.validate(request);

        assertFalse(violations.isEmpty());
        assertTrue(violations.stream()
                .anyMatch(v -> v.getMessage().contains("http:// or https://")));
    }

    private AdminProductRequest validRequest() {
        AdminProductRequest request = new AdminProductRequest();
        request.setProductName("Gentle Cleanser");
        request.setCategory("Cleansers");
        return request;
    }
}
