-- One stream per authenticated user or hashed guest cookie. The head serializes competing tabs.
CREATE TABLE store_chat_stream (
    owner_key VARCHAR(70) CHARACTER SET ascii PRIMARY KEY,
    last_turn BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE store_chat_turn (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    owner_key VARCHAR(70) CHARACTER SET ascii NOT NULL,
    conversation_id CHAR(36) CHARACTER SET ascii NOT NULL,
    request_id CHAR(36) CHARACTER SET ascii NOT NULL,
    question VARCHAR(400) NOT NULL,
    answer TEXT NOT NULL,
    product_id VARCHAR(100) CHARACTER SET ascii,
    outcome VARCHAR(24) NOT NULL,
    citations TEXT NOT NULL,
    ticket_id BIGINT,
    sent_ms BIGINT NOT NULL,
    UNIQUE KEY uq_chat_request (owner_key, request_id),
    INDEX idx_chat_history (owner_key, id),
    FOREIGN KEY (owner_key) REFERENCES store_chat_stream(owner_key),
    FOREIGN KEY (ticket_id) REFERENCES ticket(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
