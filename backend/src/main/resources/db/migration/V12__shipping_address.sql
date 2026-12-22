CREATE TABLE shipping_address (
    user_id BIGINT NOT NULL PRIMARY KEY,
    recipient VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    province VARCHAR(100) NOT NULL,
    ward VARCHAR(100) NOT NULL,
    street VARCHAR(255) NOT NULL,
    CONSTRAINT fk_shipping_user FOREIGN KEY (user_id) REFERENCES app_user(id)
);
