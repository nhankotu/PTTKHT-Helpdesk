package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.dto.PageResponse;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketEvent;
import com.helpdesk.modules.ticket.entity.TicketEventAction;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class TicketRoutingPortImpl implements TicketRoutingPort {

    private final TicketRepository ticketRepository;
    private final TicketEventRepository ticketEventRepository;
    private final TicketMessageRepository ticketMessageRepository;
    private final Clock clock;

    public TicketRoutingPortImpl(
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            Clock clock
    ) {
        this(ticketRepository, ticketEventRepository, null, clock);
    }

    @Autowired
    public TicketRoutingPortImpl(
            TicketRepository ticketRepository,
            TicketEventRepository ticketEventRepository,
            TicketMessageRepository ticketMessageRepository,
            Clock clock
    ) {
        this.ticketRepository = ticketRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.ticketMessageRepository = ticketMessageRepository;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public TicketSnapshot requireTicketSnapshot(Long ticketId) {
        Ticket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));
        return toSnapshot(t);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, TicketSnapshot> findTicketSnapshotsByIds(Collection<Long> ticketIds) {
        if (ticketIds == null || ticketIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, TicketSnapshot> result = new HashMap<>();
        for (Ticket t : ticketRepository.findAllById(ticketIds)) {
            result.put(t.getId(), toSnapshot(t));
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public TicketSlaHistory findSlaReconciliationHistory(Long ticketId) {
        if (ticketId == null) {
            return TicketSlaHistory.empty();
        }
        Instant firstPublicReplySentAt = null;
        if (ticketMessageRepository != null) {
            List<TicketMessage> replies = ticketMessageRepository
                    .findSentPublicOutboundReplies(ticketId, PageRequest.of(0, 1));
            if (!replies.isEmpty()) {
                firstPublicReplySentAt = replies.get(0).getOccurredAt();
            }
        }
        List<StatusTransitionRecord> transitions = new ArrayList<>();
        for (TicketEvent ev : ticketEventRepository.findByTicketIdOrderByCreatedAtAscIdAsc(ticketId)) {
            if ("status".equals(ev.getFieldName()) && ev.getOldValue() != null && ev.getNewValue() != null) {
                TicketStatus prev = parseTicketStatus(ev.getOldValue());
                TicketStatus next = parseTicketStatus(ev.getNewValue());
                if (prev != null && next != null) {
                    transitions.add(new StatusTransitionRecord(prev, next, ev.getCreatedAt()));
                }
            }
        }
        return new TicketSlaHistory(firstPublicReplySentAt, transitions);
    }

    private TicketStatus parseTicketStatus(String raw) {
        try {
            return TicketStatus.valueOf(raw.trim());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, Long> countOpenTicketsByAgents(Collection<Long> agentIds) {
        Map<Long, Long> counts = new HashMap<>();
        if (agentIds == null || agentIds.isEmpty()) {
            return counts;
        }
        for (Long id : agentIds) {
            counts.put(id, 0L);
        }
        for (Object[] row : ticketRepository.countOpenTicketsByAgentIds(agentIds)) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        return counts;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TicketSnapshot> listUnassignedNewTickets(java.util.List<Long> teams, Pageable pageable) {
        return PageResponse.from(
                ticketRepository.reviewQueue(TicketStatus.NEW, teams.isEmpty() ? List.of(-1L) : teams, pageable)
                        .map(this::toSnapshot)
        );
    }

    @Override
    @Transactional(noRollbackFor = OptimisticLockConflictException.class)
    public TicketSnapshot applyAssignment(
            Long ticketId,
            int expectedVersion,
            Long categoryId,
            Long teamId,
            Long agentId,
            Long actorId,
            String reason
    ) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));
        if (ticket.getVersion() != expectedVersion) {
            throw new OptimisticLockConflictException(ticket.getVersion());
        }

        Instant now = Instant.now(clock);
        String oldVal = "status=" + ticket.getStatus() + ",team=" + ticket.getTeamId() + ",agent=" + ticket.getAssignedAgentId();
        if (categoryId != null) {
            ticket.setCategoryId(categoryId);
        }
        ticket.setTeamId(teamId);
        ticket.setAssignedAgentId(agentId);
        if (ticket.getStatus() == TicketStatus.NEW && agentId != null) {
            ticket.setStatus(TicketStatus.ASSIGNED);
        }

        Ticket saved = ticketRepository.saveAndFlush(ticket);
        String newVal = "status=" + saved.getStatus() + ",team=" + saved.getTeamId() + ",agent=" + saved.getAssignedAgentId();
        ticketEventRepository.save(new TicketEvent(
                saved.getId(), actorId, TicketEventAction.ASSIGNMENT_CHANGE, "assignment", oldVal, newVal, reason, now
        ));
        return toSnapshot(saved);
    }

    private TicketSnapshot toSnapshot(Ticket t) {
        return new TicketSnapshot(
                t.getId(), t.getTicketCode(), t.getSubject(), t.getDescription(),
                t.getStatus(), t.getPriority(), t.getCategoryId(), t.getTeamId(),
                t.getAssignedAgentId(), t.getCreatedAt(), t.getVersion()
        );
    }
}
