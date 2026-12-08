-- ============================================================================
-- GlowBerrie BE - initial schema
-- V1: users + jwt_tokens (refresh tokens)
--
-- Design note (refresh tokens):
--   jwt_tokens stores REFRESH tokens only. Access tokens are stateless JWTs
--   and are never persisted. Each login / refresh rotation inserts a row;
--   logout deletes the row (revocation); a revoked/rotated token can never
--   be used again because its row no longer exists.
-- ============================================================================

CREATE TABLE users (
    user_id    INT             PRIMARY KEY AUTO_INCREMENT,
    username   VARCHAR(255)    NOT NULL UNIQUE,
    email      VARCHAR(255)    NOT NULL UNIQUE,
    password   VARCHAR(255)    NOT NULL,
    role       ENUM('ADMIN','CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
    created_at TIMESTAMP       DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP       DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE = InnoDB;

CREATE TABLE jwt_tokens (
    token_id   INT          PRIMARY KEY AUTO_INCREMENT,
    user_id    INT          NOT NULL,
    token      VARCHAR(255) NOT NULL,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP    NOT NULL,

    CONSTRAINT fk_jwt_tokens_user
        FOREIGN KEY (user_id)
        REFERENCES users (user_id)
        ON DELETE CASCADE
) ENGINE = InnoDB;

-- Refresh-token lookup and revocation rely on the token string.
CREATE INDEX idx_jwt_tokens_token ON jwt_tokens (token);