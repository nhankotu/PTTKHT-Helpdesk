-- uq_one_published_version already guarantees one published version per article.
ALTER TABLE kb_article
    DROP FOREIGN KEY fk_kb_article_current_published_version,
    DROP COLUMN current_published_version_id;
