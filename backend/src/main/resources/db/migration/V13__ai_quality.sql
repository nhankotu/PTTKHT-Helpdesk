ALTER TABLE store_chat_turn
    ADD COLUMN ended_ms BIGINT NULL,
    ADD COLUMN ai_rating TINYINT NULL,
    ADD CONSTRAINT chk_ai_rating CHECK (ai_rating IS NULL OR (ended_ms IS NOT NULL AND ai_rating BETWEEN 1 AND 5)),
    ADD INDEX idx_chat_quality(sent_ms, conversation_id);

CREATE TABLE ai_guardrail (
    id TINYINT PRIMARY KEY,
    min_confidence DECIMAL(3,2) NOT NULL CHECK (min_confidence BETWEEN 0.80 AND 1.00),
    updated_by BIGINT NULL,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);
INSERT INTO ai_guardrail(id, min_confidence) VALUES (1, 0.80);

CREATE TABLE rag_metric (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    audience VARCHAR(16) NOT NULL,
    decision VARCHAR(32) NOT NULL,
    reason_code VARCHAR(100),
    latency_ms INT NOT NULL,
    citations INT NOT NULL,
    stages JSON NOT NULL,
    INDEX idx_rag_metric_time(created_at)
);
