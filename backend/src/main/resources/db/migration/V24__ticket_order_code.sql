ALTER TABLE ticket
    ADD COLUMN order_code VARCHAR(80) NULL AFTER description,
    ADD INDEX idx_ticket_order_code (order_code);
