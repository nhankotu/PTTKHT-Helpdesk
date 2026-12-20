package com.helpdesk.modules.ticket.repository;

import com.helpdesk.modules.ticket.entity.QueueSla;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketPriority;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Optional;

public interface TicketRepository extends JpaRepository<Ticket, Long> {

    String CLAIMABLE = """
            t.assignedAgentId IS NULL AND t.status = 'NEW'
            AND (t.teamId IN :allowedTeamIds OR (t.teamId IS NULL AND EXISTS
                (SELECT h.id FROM ChatHandoff h WHERE h.ticketId = t.id AND h.outcome = 'HANDOFF')
                AND EXISTS (SELECT r.id FROM ClassificationResult r WHERE r.ticketId = t.id
                    AND r.outcome IN ('REVIEW_REQUIRED','FAILED'))))
            """;

    @Query("SELECT t FROM Ticket t WHERE t.id = :id AND " + CLAIMABLE)
    Optional<Ticket> findClaimable(@Param("id") Long id, @Param("allowedTeamIds") Collection<Long> teams);

    interface HandoffTurn {
        Long getId();
        String getCustomerName();
        String getQuestion();
        String getAnswer();
        String getProductId();
        Long getSentMs();
    }

    @Query(value = """
            SELECT c.id, cu.full_name AS customerName, c.question, c.answer,
                   c.product_id AS productId, c.sent_ms AS sentMs
            FROM store_chat_turn h
            JOIN ticket t ON t.id = h.ticket_id
            JOIN customer cu ON cu.id = t.customer_id
            JOIN store_chat_turn c ON c.owner_key = h.owner_key AND c.conversation_id = h.conversation_id
                                    AND c.id <= h.id
            WHERE h.ticket_id = :ticketId AND h.outcome = 'HANDOFF'
              AND t.assigned_agent_id = :agent AND t.team_id IN (:teams)
            ORDER BY c.id
            """, nativeQuery = true)
    java.util.List<HandoffTurn> handoffTurns(@Param("ticketId") Long ticketId, @Param("agent") Long agent,
                                            @Param("teams") Collection<Long> teams);

    Optional<Ticket> findByTicketCode(String ticketCode);

    Optional<Ticket> findFirstByConversationIdOrderByCreatedAtDesc(Long conversationId);

    @Query("""
            SELECT t FROM Ticket t WHERE t.status = :status AND t.assignedAgentId IS NULL
              AND (t.teamId IS NULL OR t.teamId IN :teams) ORDER BY t.createdAt ASC
            """)
    Page<Ticket> reviewQueue(@Param("status") TicketStatus status, @Param("teams") Collection<Long> teams, Pageable pageable);

    @Query("""
            SELECT t.assignedAgentId, COUNT(t.id)
            FROM Ticket t
            WHERE t.assignedAgentId IN :agentIds
              AND t.status IN ('NEW', 'IN_PROGRESS')
            GROUP BY t.assignedAgentId
            """)
    java.util.List<Object[]> countOpenTicketsByAgentIds(@Param("agentIds") Collection<Long> agentIds);

    Page<Ticket> findByCustomerIdOrderByCreatedAtDesc(Long customerId, Pageable pageable);

    Page<Ticket> findByCustomerIdAndStatusOrderByCreatedAtDesc(Long customerId, TicketStatus status, Pageable pageable);

    interface QueueRow {
        Ticket getTicket();
        QueueSla getSla();
        String getCustomerName();
    }

    @Query("""
            SELECT t AS ticket, s AS sla, COALESCE(NULLIF(TRIM(u.fullName), ''), c.fullName) AS customerName
            FROM Ticket t
            LEFT JOIN Customer c ON c.id = t.customerId
            LEFT JOIN AppUser u ON u.id = c.userId
            LEFT JOIN QueueSla s ON :supervisor = false AND s.ticketId = t.id AND t.status <> 'CANCELLED'
            WHERE (:urgency IS NULL OR s.urgency = :urgency)
              AND ((:completed = true AND t.status IN ('RESOLVED','CLOSED'))
                OR (:completed = false AND (:status IS NULL OR t.status = :status)))
              AND (:priority IS NULL OR t.priority = :priority)
              AND (:categoryId IS NULL OR t.categoryId = :categoryId)
              AND (:teamId IS NULL OR t.teamId = :teamId)
              AND (:assignedAgentId IS NULL OR t.assignedAgentId = :assignedAgentId)
              AND (:unassignedOnly = false OR t.assignedAgentId IS NULL)
              AND (:keyword IS NULL OR LOWER(t.subject) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(t.ticketCode) LIKE LOWER(CONCAT('%', :keyword, '%')))
              AND ((:supervisor = true AND (t.teamId IN :allowedTeamIds
                        OR (t.teamId IS NULL AND t.assignedAgentId IS NULL)))
                   OR (:supervisor = false AND t.assignedAgentId = :currentUserId AND t.teamId IN :allowedTeamIds)
                   OR (:includePool = true AND (
            """ + CLAIMABLE + """
                   )))
            ORDER BY CASE WHEN s.urgency <= 2 THEN s.urgency ELSE 3 END,
                     CASE WHEN s.urgency <= 2 THEN s.deadlineAt ELSE NULL END
            """)
    Page<QueueRow> searchStaffTickets(
            @Param("urgency") Integer urgency,
            @Param("status") TicketStatus status,
            @Param("priority") TicketPriority priority,
            @Param("categoryId") Long categoryId,
            @Param("teamId") Long teamId,
            @Param("assignedAgentId") Long assignedAgentId,
            @Param("unassignedOnly") boolean unassignedOnly,
            @Param("keyword") String keyword,
            @Param("supervisor") boolean supervisor,
            @Param("includePool") boolean includePool,
            @Param("completed") boolean completed,
            @Param("currentUserId") Long currentUserId,
            @Param("allowedTeamIds") Collection<Long> allowedTeamIds,
            Pageable pageable
    );
}
