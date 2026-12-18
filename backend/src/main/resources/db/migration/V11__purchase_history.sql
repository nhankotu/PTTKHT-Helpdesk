-- Read-only purchase summaries supplied by the sales system, independent of shopping carts.
CREATE TABLE purchase_history (
    customer_id BIGINT NOT NULL,
    order_code VARCHAR(80) NOT NULL,
    purchased_at TIMESTAMP(6) NOT NULL,
    product_summary VARCHAR(1000) NOT NULL,
    total_vnd BIGINT NOT NULL CHECK (total_vnd >= 0),
    PRIMARY KEY (customer_id, order_code),
    CONSTRAINT fk_purchase_customer FOREIGN KEY (customer_id) REFERENCES customer(id),
    INDEX ix_purchase_date (customer_id, purchased_at, order_code)
);
