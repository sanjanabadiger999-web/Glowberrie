-- Full refresh JWTs (with a unique jti claim) exceed VARCHAR(255).
-- Widen the column so the complete token is always stored.
-- InnoDB's max index key is 3072 bytes; with utf8mb4 a full VARCHAR(1000)
-- index would be 4000 bytes, so the lookup index becomes a 255-char prefix
-- index (1020 bytes). Equality lookups (findByToken/deleteByToken) still use it.
ALTER TABLE jwt_tokens DROP INDEX idx_jwt_tokens_token;
ALTER TABLE jwt_tokens MODIFY COLUMN token VARCHAR(1000) NOT NULL;
CREATE INDEX idx_jwt_tokens_token ON jwt_tokens (token(255));