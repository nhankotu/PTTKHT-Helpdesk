package com.helpdesk.modules.knowledge.repository;

import com.helpdesk.modules.knowledge.entity.KbAccessScope;
import com.helpdesk.modules.knowledge.entity.KbArticle;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.helpdesk.modules.knowledge.dto.KbDocumentDto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface KbArticleRepository extends JpaRepository<KbArticle, Long> {

    boolean existsByArticleCode(String articleCode);

    Optional<KbArticle> findByArticleCode(String articleCode);

    @Query("""
            select a from KbArticle a join KbVersion v on v.articleId = a.id
            where a.accessScope = :scope and v.status = 'PUBLISHED'
            order by a.updatedAt desc, a.id desc
            """)
    Page<KbArticle> findPublishedByScope(
            KbAccessScope scope, Pageable pageable
    );

    @Query("""
            select new com.helpdesk.modules.knowledge.dto.KbDocumentDto(
                a.id, a.articleCode, v.title, v.summary, v.content, v.versionNumber,
                case when a.accessScope = 'PUBLIC' then true else false end)
            from KbArticle a join KbVersion v on v.articleId = a.id
            where v.status = 'PUBLISHED' and (:scope is null or a.accessScope = :scope)
              and (:keyword = '' or locate(lower(:keyword), lower(a.articleCode)) > 0
                or locate(lower(:keyword), lower(v.title)) > 0
                or locate(lower(:keyword), lower(v.summary)) > 0)
            order by v.publishedAt desc, a.id desc
            """)
    Page<KbDocumentDto> findDocuments(KbAccessScope scope, String keyword, Pageable pageable);

    Page<KbArticle> findAllByOrderByUpdatedAtDesc(Pageable pageable);
}
