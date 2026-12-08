-- ============================================================================
-- GlowBerrie BE - customer product reviews
-- V6: product_review
--
-- Design note:
--   Reviews live in the glowberrie schema (Flyway-managed) while the catalog
--   lives in ecommerce_db, so product_id is a plain INT with no cross-schema
--   foreign key. The catalog id space is stable (pid from skincare.xlsx), and
--   the API validates the id against the catalog before inserting.
--   user_id IS a real FK: a review always belongs to a registered customer.
--   UNIQUE (product_id, user_id) = one review per customer per product.
-- ============================================================================

CREATE TABLE product_review (
    review_id   INT       PRIMARY KEY AUTO_INCREMENT,
    product_id  INT       NOT NULL,
    user_id     INT       NOT NULL,
    rating      INT       NOT NULL,
    review_text TEXT      NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_product_review_user
        FOREIGN KEY (user_id)
        REFERENCES users (user_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_product_review_rating
        CHECK (rating BETWEEN 1 AND 5),

    CONSTRAINT uq_product_review_user UNIQUE (product_id, user_id)
) ENGINE = InnoDB;

-- Product detail page loads the reviews for one product, newest first.
CREATE INDEX idx_product_review_product ON product_review (product_id, created_at);
