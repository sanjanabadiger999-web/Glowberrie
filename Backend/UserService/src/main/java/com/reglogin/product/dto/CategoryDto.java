package com.reglogin.product.dto;

/** Category name plus how many products it holds. */
public class CategoryDto {

    private final String category;
    private final long productCount;

    public CategoryDto(String category, long productCount) {
        this.category = category;
        this.productCount = productCount;
    }

    public String getCategory() {
        return category;
    }

    public long getProductCount() {
        return productCount;
    }
}
