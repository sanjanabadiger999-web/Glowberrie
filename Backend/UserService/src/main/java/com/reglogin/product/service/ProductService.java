package com.reglogin.product.service;

import com.reglogin.product.dto.CategoryDto;
import com.reglogin.product.dto.ProductDto;
import com.reglogin.product.entity.Product;
import com.reglogin.product.exception.ProductNotFoundException;
import com.reglogin.product.repository.ProductRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/**
 * Catalog reads for the storefront. Image URLs are served exactly as stored in
 * ecommerce_db (imported from skincare.xlsx); nothing here rewrites them.
 */
@Service
public class ProductService {

    private static final int DEFAULT_LIMIT = 20;
    private static final int MAX_LIMIT = 100;

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getAllProducts() {
        return ProductDto.from(productRepository.findAllWithImages());
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getProductsByCategory(String category) {
        if (category == null || category.isBlank()) {
            return getAllProducts();
        }
        return ProductDto.from(productRepository.findAllWithImagesByCategory(category.trim()));
    }

    @Transactional(readOnly = true)
    public ProductDto getProduct(Long pid) {
        return productRepository.findWithImagesById(pid)
                .map(ProductDto::from)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
    }

    /** Product entity for internal callers (e.g. cart validation). */
    @Transactional(readOnly = true)
    public Product requireProductEntity(Long pid) {
        return productRepository.findWithImagesById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
    }

    /**
     * Live price a customer pays for display (cart), using the same discount
     * rule as checkout. Returns null only when the database itself has no
     * price - never a default.
     */
    @Transactional(readOnly = true)
    public BigDecimal getCurrentPrice(Long pid) {
        return productRepository.findById(pid)
                .map(Product::getEffectivePrice)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<ProductDto> search(String query) {
        String q = query == null ? "" : query.trim();
        if (q.isEmpty()) {
            return List.of();
        }
        return ProductDto.from(productRepository.search(q));
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getNewProducts(int limit) {
        return ProductDto.from(productRepository.findNewest(PageRequest.of(0, clamp(limit))));
    }

    /**
     * Only products that are actually discounted. With the current catalog
     * (no price data) this correctly returns an empty list.
     */
    @Transactional(readOnly = true)
    public List<ProductDto> getOffers(int limit) {
        return ProductDto.from(productRepository.findWithActiveOffer(PageRequest.of(0, clamp(limit))));
    }

    @Transactional(readOnly = true)
    public List<ProductDto> getSimilar(Long pid, int limit) {
        Product product = productRepository.findWithImagesById(pid)
                .orElseThrow(() -> new ProductNotFoundException("Product not found: " + pid));
        return ProductDto.from(
                productRepository.findSimilar(pid, product.getCategory(), PageRequest.of(0, clamp(limit))));
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> getCategories() {
        return productRepository.countByCategory().stream()
                .map(c -> new CategoryDto(c.getCategory(), c.getProductCount()))
                .toList();
    }

    private int clamp(int limit) {
        if (limit <= 0) {
            return DEFAULT_LIMIT;
        }
        return Math.min(limit, MAX_LIMIT);
    }
}
