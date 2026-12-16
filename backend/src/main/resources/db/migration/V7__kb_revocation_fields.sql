ALTER TABLE kb_version
    ADD COLUMN revoked_by BIGINT NULL AFTER archived_at,
    ADD COLUMN revoke_reason TEXT NULL AFTER revoked_by,
    ADD CONSTRAINT fk_kb_version_revoker FOREIGN KEY (revoked_by) REFERENCES app_user(id);
