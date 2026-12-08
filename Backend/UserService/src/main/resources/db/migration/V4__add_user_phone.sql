-- ============================================================================
-- GlowBerrie BE - customer phone number
-- V4: add users.phone
--
-- Design note:
--   Nullable so the 11 already-registered customers keep working untouched
--   (MySQL allows any number of NULLs in a UNIQUE index). New registrations
--   must supply a phone number; the API rejects blanks at validation time.
--   Stored as the bare 10-digit form (leading +91 / spacing is stripped by
--   the service before persisting) so uniqueness is meaningful.
-- ============================================================================

ALTER TABLE users
    ADD COLUMN phone VARCHAR(20) NULL AFTER email;

-- Phone is unique like username/email, so a duplicate phone is rejected
-- with 409 instead of silently creating a second account.
CREATE UNIQUE INDEX idx_users_phone ON users (phone);
