package com.helpdesk.modules.sla.repository;

import com.helpdesk.modules.sla.entity.SlaEvent;
import com.helpdesk.modules.sla.entity.SlaEventType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface SlaEventRepository extends JpaRepository<SlaEvent, Long> {

    boolean existsByTicketSlaIdAndEventType(Long ticketSlaId, SlaEventType eventType);

    List<SlaEvent> findByTicketSlaIdOrderByCreatedAtAsc(Long ticketSlaId);

    Page<SlaEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<SlaEvent> findByEventTypeOrderByCreatedAtDesc(SlaEventType eventType, Pageable pageable);

    @Query(
            value = """
                    SELECT se FROM SlaEvent se
                    JOIN TicketSla ts ON ts.id = se.ticketSlaId
                    JOIN Ticket t ON t.id = ts.ticketId
                    WHERE (:eventType IS NULL OR se.eventType = :eventType)
                      AND (
                          t.assignedAgentId = :userId
                          OR t.teamId IN :allowedTeamIds
                          OR (t.teamId IS NULL AND t.assignedAgentId IS NULL)
                      )
                    """,
            countQuery = """
                    SELECT COUNT(se) FROM SlaEvent se
                    JOIN TicketSla ts ON ts.id = se.ticketSlaId
                    JOIN Ticket t ON t.id = ts.ticketId
                    WHERE (:eventType IS NULL OR se.eventType = :eventType)
                      AND (
                          t.assignedAgentId = :userId
                          OR t.teamId IN :allowedTeamIds
                          OR (t.teamId IS NULL AND t.assignedAgentId IS NULL)
                      )
                    """
    )
    Page<SlaEvent> findScopedEscalationEvents(
            @Param("eventType") SlaEventType eventType,
            @Param("userId") Long userId,
            @Param("allowedTeamIds") Collection<Long> allowedTeamIds,
            Pageable pageable
    );
}
