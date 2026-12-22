package com.helpdesk.modules.ticket.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.Subselect;
import org.hibernate.annotations.Synchronize;

import java.time.Instant;

/** One SLA per ticket so urgency filtering and ordering precede pagination. */
@Entity
@Immutable
@Synchronize("ticket_sla")
@Subselect("""
    SELECT ticket_id, metric, deadline_at, urgency FROM (
        SELECT states.*, ROW_NUMBER() OVER (
            PARTITION BY ticket_id ORDER BY urgency, deadline_at, metric
        ) AS position_in_ticket
        FROM (
            SELECT ticket_id, metric, deadline_at,
                CASE
                    WHEN tracking_status = 'RUNNING' AND deadline_at < UTC_TIMESTAMP(6) THEN 0
                    WHEN tracking_status = 'RUNNING' AND
                        TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(6), deadline_at)
                            <= target_seconds * (1 - warning_ratio) THEN 1
                    WHEN tracking_status = 'RUNNING' THEN 2
                    WHEN breached_at IS NOT NULL OR completed_at > deadline_at THEN 3
                    ELSE 4
                END AS urgency
            FROM ticket_sla WHERE tracking_status <> 'CANCELLED'
        ) states
    ) ranked WHERE position_in_ticket = 1
    """)
public class QueueSla {
    @Id private Long ticketId;
    private String metric;
    private Instant deadlineAt;
    private int urgency;

    public record Summary(String state, String metric, Instant deadlineAt) {}

    public Summary summary() {
        String state = switch (urgency) {
            case 0 -> "OVERDUE";
            case 1 -> "WARNING";
            case 2 -> "RUNNING";
            case 3 -> "LATE";
            default -> "ON_TIME";
        };
        return new Summary(state, metric, deadlineAt);
    }
}
