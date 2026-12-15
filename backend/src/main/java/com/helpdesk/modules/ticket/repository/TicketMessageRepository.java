package com.helpdesk.modules.ticket.repository;

import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface TicketMessageRepository extends JpaRepository<TicketMessage, Long> {

    /**
     * HARD INVARIANT: Khách hàng CHỈ được đọc tin nhắn visibility = 'PUBLIC',
     * và với tin OUTBOUND chỉ hiển thị khi đã gửi thành công (SENT / DELIVERED).
     */
    @Query("""
            SELECT m FROM TicketMessage m
            WHERE m.ticketId = :ticketId
              AND m.visibility = 'PUBLIC'
              AND (m.direction = 'INBOUND' OR m.deliveryStatus IN ('SENT', 'DELIVERED'))
            ORDER BY m.occurredAt ASC, m.id ASC
            """)
    List<TicketMessage> findPublicMessagesByTicketId(@Param("ticketId") Long ticketId);

    @Query("""
            SELECT m FROM TicketMessage m
            WHERE m.ticketId = :ticketId
              AND m.visibility = 'PUBLIC'
              AND m.direction = 'OUTBOUND'
              AND m.autoAck = false
              AND m.deliveryStatus IN ('SENT', 'DELIVERED')
            ORDER BY m.occurredAt ASC, m.id ASC
            """)
    List<TicketMessage> findSentPublicOutboundReplies(@Param("ticketId") Long ticketId, Pageable pageable);

    List<TicketMessage> findByTicketIdOrderByOccurredAtAscIdAsc(Long ticketId);

    List<TicketMessage> findByTicketIdAndVisibilityOrderByOccurredAtAscIdAsc(Long ticketId, MessageVisibility visibility);

    Optional<TicketMessage> findByConversationIdAndExternalMessageId(Long conversationId, String externalMessageId);

    Optional<TicketMessage> findByIdAndTicketId(Long id, Long ticketId);
}
