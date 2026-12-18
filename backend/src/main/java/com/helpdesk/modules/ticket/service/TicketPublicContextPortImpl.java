package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.SecurityUtils;
import com.helpdesk.modules.ticket.entity.MessageSenderType;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TicketPublicContextPortImpl implements TicketPublicContextPort {

    private final TicketRepository ticketRepository;
    private final TicketMessageRepository ticketMessageRepository;

    public TicketPublicContextPortImpl(
            TicketRepository ticketRepository,
            TicketMessageRepository ticketMessageRepository
    ) {
        this.ticketRepository = ticketRepository;
        this.ticketMessageRepository = ticketMessageRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public TicketPublicContext requirePublicContext(Long ticketId) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));
        var principal = SecurityUtils.requireCurrentPrincipal();
        if (!principal.canReadTicket(ticket.getTeamId(), ticket.getAssignedAgentId()))
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Bạn không có quyền truy cập ticket này.");
        // HARD INVARIANT: Lọc cứng visibility = 'PUBLIC' ngay ở câu JPQL Repository
        List<TicketMessage> messages = ticketMessageRepository.findPublicMessagesByTicketId(ticketId);
        return new TicketPublicContext(ticket.getId(), ticket.getSubject(), ticket.getStatus(), messages.stream().map(TicketMessage::getBody).toList(),
                messages.stream().filter(m -> !m.isAutoAck() && m.getSenderType() != MessageSenderType.SYSTEM)
                        .map(m -> new PublicMessage("message:" + m.getId(), m.getBody(), m.getSenderType() == MessageSenderType.CUSTOMER)).toList());
    }
}
