-- Only the opaque cookie identifies a guest. Product data stays in store_product.
CREATE TABLE store_guest_cart (
    guest_hash BINARY(32) PRIMARY KEY,
    version BIGINT NOT NULL,
    items JSON NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    INDEX ix_guest_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE store_product_comment (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    product_id VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    user_id BIGINT,
    guest_hash BINARY(32),
    body VARCHAR(1000) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT chk_comment_author CHECK ((user_id IS NULL) <> (guest_hash IS NULL)),
    CONSTRAINT fk_comment_product FOREIGN KEY (product_id) REFERENCES store_product(id),
    CONSTRAINT fk_comment_author FOREIGN KEY (user_id) REFERENCES app_user(id),
    INDEX ix_comment_user (user_id, product_id, id),
    INDEX ix_comment_guest (guest_hash, product_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
