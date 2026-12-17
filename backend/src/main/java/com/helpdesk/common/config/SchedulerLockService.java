package com.helpdesk.common.config;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Distributed lock nhẹ trên bảng shedlock (MySQL 8.0) để các @Scheduled worker
 * không chạy trùng đồng thời khi scale nhiều replica.
 */
@Component
public class SchedulerLockService {

    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;
    private final TransactionTemplate txRequiresNew;
    private final String instanceId = "node-" + UUID.randomUUID().toString().substring(0, 8);

    public SchedulerLockService(
            JdbcTemplate jdbcTemplate,
            Clock clock,
            PlatformTransactionManager transactionManager
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.txRequiresNew = template;
    }

    public boolean tryAcquire(String lockName, Duration ttl) {
        Boolean acquired = txRequiresNew.execute(status -> {
            Instant now = Instant.now(clock);
            Instant lockUntil = now.plus(ttl);
            Timestamp nowTs = Timestamp.from(now);
            Timestamp untilTs = Timestamp.from(lockUntil);

            int updated = jdbcTemplate.update(
                    "UPDATE shedlock SET lock_until = ?, locked_at = ?, locked_by = ? WHERE name = ? AND lock_until <= ?",
                    untilTs, nowTs, instanceId, lockName, nowTs
            );
            if (updated > 0) {
                return true;
            }
            int inserted = jdbcTemplate.update(
                    "INSERT IGNORE INTO shedlock (name, lock_until, locked_at, locked_by) VALUES (?, ?, ?, ?)",
                    lockName, untilTs, nowTs, instanceId
            );
            return inserted > 0;
        });
        return Boolean.TRUE.equals(acquired);
    }

    public void release(String lockName) {
        txRequiresNew.execute(status -> {
            Timestamp nowTs = Timestamp.from(Instant.now(clock));
            jdbcTemplate.update(
                    "UPDATE shedlock SET lock_until = ? WHERE name = ? AND locked_by = ?",
                    nowTs, lockName, instanceId
            );
            return null;
        });
    }
}
