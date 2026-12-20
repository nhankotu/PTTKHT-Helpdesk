package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.routing.entity.AssignmentHistory;
import com.helpdesk.modules.routing.entity.AssignmentSource;
import com.helpdesk.modules.routing.repository.AssignmentHistoryRepository;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketEvent;
import com.helpdesk.modules.ticket.entity.TicketEventAction;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Set;

@Service
public class TicketClaimService {
    private final TicketRepository tickets;
    private final TicketEventRepository events;
    private final AssignmentHistoryRepository history;
    private final Clock clock;

    public TicketClaimService(TicketRepository tickets, TicketEventRepository events,
                              AssignmentHistoryRepository history, Clock clock) {
        this.tickets = tickets;
        this.events = events;
        this.history = history;
        this.clock = clock;
    }

    @Transactional
    public void claim(HelpdeskUserPrincipal agent, Long id, int version, Long requestedTeam) {
        if (!agent.roles().equals(Set.of("AGENT")) || agent.teamIds().isEmpty()) {
            throw BusinessException.forbidden(ErrorCode.TEAM_SCOPE_DENIED, "Bạn chưa thuộc nhóm hỗ trợ.");
        }
        Ticket ticket = tickets.findClaimable(id, agent.teamIds()).orElseThrow(() ->
                BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Ticket đã được nhận hoặc ngoài phạm vi."));
        if (ticket.getVersion() != version) throw new OptimisticLockConflictException(ticket.getVersion());
        Long team = ticket.getTeamId() == null ? requestedTeam : ticket.getTeamId();
        if (!agent.isInTeam(team) || (requestedTeam != null && !requestedTeam.equals(team))) {
            throw BusinessException.forbidden(ErrorCode.TEAM_SCOPE_DENIED, "Chọn nhóm hỗ trợ của bạn.");
        }
        Instant now = clock.instant();
        String previous = ticket.getStatus().name();
        ticket.setTeamId(team);
        ticket.setAssignedAgentId(agent.userId());
        tickets.saveAndFlush(ticket); // @Version arbitrates concurrent claims and automatic routing.
        String reason = "Nhân viên tự tiếp nhận";
        history.save(new AssignmentHistory(id, ticket.getCategoryId(), team, agent.userId(),
                agent.userId(), AssignmentSource.MANUAL, reason, now));
        events.save(new TicketEvent(id, agent.userId(), TicketEventAction.ASSIGNMENT_CHANGE,
                "assignment", null, "team=" + team + ",agent=" + agent.userId(), reason, now));
        events.save(new TicketEvent(id, agent.userId(), TicketEventAction.STATUS_CHANGE,
                "status", previous, ticket.getStatus().name(), reason, now));
    }
}
