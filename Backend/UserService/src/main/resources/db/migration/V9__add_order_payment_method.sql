-- Additive only: existing orders keep their online-payment history.
ALTER TABLE orders
    ADD COLUMN payment_method VARCHAR(16) NOT NULL DEFAULT 'RAZORPAY' AFTER status;

CREATE INDEX idx_orders_payment_method ON orders(payment_method);
