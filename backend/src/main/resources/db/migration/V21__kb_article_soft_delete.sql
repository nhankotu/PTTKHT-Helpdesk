ALTER TABLE kb_article
    ADD COLUMN deleted_at DATETIME(6) NULL,
    ADD COLUMN deleted_by BIGINT NULL,
    ADD CONSTRAINT fk_kb_article_deleted_by FOREIGN KEY (deleted_by) REFERENCES app_user(id);
