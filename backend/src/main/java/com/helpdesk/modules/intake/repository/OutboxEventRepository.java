package com.helpdesk.modules.intake.repository;

import com.helpdesk.modules.intake.entity.OutboxEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, Long> {

    /**
     * Đọc batch sự kiện đến hạn xử lý (hoặc lease bị hết hạn do worker crash)
     * theo chuẩn MySQL 8.0 FOR UPDATE SKIP LOCKED để nhiều Worker chạy song song không xử lý trùng.
     */
    @Query(value = """
            SELECT * FROM outbox_event
            WHERE (publish_status = 'PENDING' AND (next_retry_at IS NULL OR next_retry_at <= :now))
               OR (publish_status = 'PROCESSING' AND locked_until <= :now)
            ORDER BY created_at ASC
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<OutboxEvent> lockClaimableBatch(@Param("now") Instant now, @Param("limit") int limit);
}
