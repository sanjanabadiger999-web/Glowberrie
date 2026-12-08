package com.reglogin.product.controller;

import com.reglogin.product.dto.CategoryDto;
import com.reglogin.product.dto.ProductDto;
import com.reglogin.product.service.ProductService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Public catalog API - no authentication required.
 * Image URLs are the exact values imported from skincare.xlsx.
 */
@RestController
@RequestMapping("/api")
public class ProductController {

    private static final CacheControl CATALOG_CACHE = CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic();
    private static final CacheControl SEARCH_CACHE = CacheControl.maxAge(30, TimeUnit.SECONDS).cachePublic();

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping("/products")
    public ResponseEntity<List<ProductDto>> products(@RequestParam(required = false) String category) {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getProductsByCategory(category));
    }

    @GetMapping("/products/categories")
    public ResponseEntity<List<CategoryDto>> categories() {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getCategories());
    }

    /**
     * /api/products/search?q=vitamin
     * /api/products/new?limit=12
     * /api/products/offers?limit=12
     * These are declared before /{pid} so the literal paths win.
     */
    @GetMapping("/products/search")
    public ResponseEntity<List<ProductDto>> search(@RequestParam(name = "q", required = false) String query,
                                   @RequestParam(name = "name", required = false) String name) {
        String term = (query != null && !query.isBlank()) ? query : name;
        return ResponseEntity.ok()
                .cacheControl(SEARCH_CACHE)
                .body(productService.search(term));
    }

    @GetMapping("/products/new")
    public ResponseEntity<List<ProductDto>> newProducts(@RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getNewProducts(limit == null ? 0 : limit));
    }

    @GetMapping("/products/offers")
    public ResponseEntity<List<ProductDto>> offers(@RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getOffers(limit == null ? 0 : limit));
    }

    @GetMapping("/products/{pid}")
    public ResponseEntity<ProductDto> product(@PathVariable Long pid) {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getProduct(pid));
    }

    @GetMapping("/products/{pid}/similar")
    public ResponseEntity<List<ProductDto>> similar(@PathVariable Long pid,
                                    @RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok()
                .cacheControl(CATALOG_CACHE)
                .body(productService.getSimilar(pid, limit == null ? 0 : limit));
    }
}
