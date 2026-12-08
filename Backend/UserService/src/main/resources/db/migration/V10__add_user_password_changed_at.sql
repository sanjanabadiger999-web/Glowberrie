ALTER TABLE users
    ADD COLUMN password_changed_at DATETIME(6) NULL AFTER password;
