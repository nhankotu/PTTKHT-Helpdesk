-- V6: Security & Outbox Hardening (ISS-02, ISS-03, ISS-07, ISS-09)

-- 1. Outbox lease & retry backoff columns
ALTER TABLE outbox_event
    DROP CHECK chk_outbox_status,
    ADD COLUMN locked_until DATETIME(6) NULL AFTER retry_count,
    ADD COLUMN next_retry_at DATETIME(6) NULL AFTER locked_until,
    ADD CONSTRAINT chk_outbox_status CHECK (publish_status IN ('PENDING', 'PROCESSING', 'PUBLISHED', 'FAILED'));

CREATE INDEX idx_outbox_poll ON outbox_event (publish_status, next_retry_at, created_at);

-- 2. Token versioning on app_user for immediate access token revocation
ALTER TABLE app_user
    ADD COLUMN token_version INT NOT NULL DEFAULT 0 AFTER is_available;

-- 3. Persistent refresh token table for rotation and logout revocation
CREATE TABLE refresh_token (
    id         BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_refresh_token_hash (token_hash),
    KEY idx_refresh_token_user (user_id, revoked_at),
    CONSTRAINT fk_refresh_token_user FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Distributed scheduler lock table for multi-replica SLA scanning
CREATE TABLE shedlock (
    name       VARCHAR(64) NOT NULL PRIMARY KEY,
    lock_until TIMESTAMP(3) NOT NULL,
    locked_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    locked_by  VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
