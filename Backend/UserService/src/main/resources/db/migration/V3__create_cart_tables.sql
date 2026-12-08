-- ============================================================================
-- GlowBerrie BE - customer cart
-- V3: cart + cart_item
--
-- Design note:
--   Each authenticated CUSTOMER has exactly ONE cart (cart.user_id UNIQUE).
--   Products live in the separate ecommerce_db (ProductService); the cart keeps
--   a snapshot of the display fields (name/category/image_url) plus a nullable
--   unit_price. unit_price is NULL when the catalog has no price data - the
--   cart never invents prices. Subtotals are computed from snapshot prices.
-- ============================================================================

CREATE TABLE cart (
    cart_id    INT          PRIMARY KEY AUTO_INCREMENT,
    user_id    INT          NOT NULL UNIQUE,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_cart_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE cart_item (
    item_id      INT           PRIMARY KEY AUTO_INCREMENT,
    cart_id      INT           NOT NULL,
    product_id   INT           NOT NULL,
    product_name VARCHAR(255)  NOT NULL,
    category     VARCHAR(100)  NULL,
    image_url    TEXT          NULL,
    unit_price   DECIMAL(10,2) NULL,
    quantity     INT           NOT NULL DEFAULT 1,
    added_at     TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_cart_item_cart
        FOREIGN KEY (cart_id) REFERENCES cart (cart_id) ON DELETE CASCADE,
    CONSTRAINT uq_cart_item_product UNIQUE (cart_id, product_id)
) ENGINE = InnoDB;

-- Per-cart product lookup for add/increment (upsert) and updates.
CREATE INDEX idx_cart_item_cart_product ON cart_item (cart_id, product_id);