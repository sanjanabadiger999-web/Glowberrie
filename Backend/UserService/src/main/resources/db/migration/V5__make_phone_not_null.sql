-- ============================================================================
-- GlowBerrie BE - make phone mandatory
-- V5: users.phone -> NOT NULL UNIQUE
--
-- Why:
--   Phone number is REQUIRED at registration and must be unique. V4 added the
--   column as nullable so the accounts created before it kept working; this
--   migration finishes the job.
--
-- Legacy backfill:
--   The 11 accounts that predate the phone field are all local test accounts
--   (alice, runalltest, glowtest, cartuser*, regcheck, browser*). They get a
--   clearly synthetic, unique placeholder of the form 9000000<user_id> so the
--   NOT NULL constraint can be applied. These are NOT real numbers - update
--   them if any of those accounts is a real customer.
-- ============================================================================

UPDATE users
SET phone = CONCAT('9000000', LPAD(user_id, 2, '0'))
WHERE phone IS NULL;

-- Defensive: a unique index already exists (V4); just tighten nullability.
ALTER TABLE users
    MODIFY COLUMN phone VARCHAR(20) NOT NULL;
