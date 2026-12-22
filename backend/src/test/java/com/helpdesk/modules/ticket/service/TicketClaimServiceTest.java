package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.routing.service.AssignmentLog;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TicketClaimServiceTest {
    private final TicketRepository tickets = mock(TicketRepository.class);
    private final TicketEventRepository events = mock(TicketEventRepository.class);
    private final AssignmentLog history = mock(AssignmentLog.class);
    private final TicketClaimService service = new TicketClaimService(tickets, events, history, Clock.systemUTC());
    private final HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(16L, "agent@example.test", Set.of("AGENT"), Set.of(1L), null);
    private final Ticket ticket = new Ticket("TEST", 1L, 1L, null, 1L, null, "Test", "Test", Instant.now());

    @Test
    void claimAssignsCallerAndRecordsProgress() {
        when(tickets.findClaimable(5L, agent.teamIds())).thenReturn(Optional.of(ticket));
        service.claim(agent, 5L, 0, 1L);
        assertEquals(agent.userId(), ticket.getAssignedAgentId());
        assertEquals(1L, ticket.getTeamId());
        assertEquals(TicketStatus.IN_PROGRESS, ticket.getStatus());
        verify(tickets).saveAndFlush(ticket);
        verify(history).record(any());
        verify(events, times(2)).save(any());
    }

    @Test
    void changingAgentRequiresAnExplicitRelease() {
        ticket.setTeamId(1L);
        ticket.setAssignedAgentId(16L);
        assertThrows(BusinessException.class, () -> ticket.setAssignedAgentId(17L));
        assertEquals(16L, ticket.getAssignedAgentId());
        assertEquals(TicketStatus.IN_PROGRESS, ticket.getStatus());
        ticket.setAssignedAgentId(null);
        assertNull(ticket.getAssignedAgentId());
        assertEquals(1L, ticket.getTeamId());
        assertEquals(TicketStatus.NEW, ticket.getStatus());
        ticket.setAssignedAgentId(17L);
        assertEquals(17L, ticket.getAssignedAgentId());
        assertEquals(TicketStatus.IN_PROGRESS, ticket.getStatus());
    }

    @Test
    void changingOwnerMovesOnlyOpenTicketsBetweenQueueAndWorkInProgress() {
        ticket.setAssignedAgentId(16L);
        assertEquals(TicketStatus.IN_PROGRESS, ticket.getStatus());
        ticket.setAssignedAgentId(null);
        assertEquals(TicketStatus.NEW, ticket.getStatus());
        ticket.setStatus(TicketStatus.RESOLVED);
        ticket.setAssignedAgentId(16L);
        assertEquals(TicketStatus.RESOLVED, ticket.getStatus());
    }

    @Test
    void rejectsUnavailableStaleOrWrongTeamWithoutWriting() {
        assertThrows(BusinessException.class, () -> service.claim(agent, 5L, 0, 1L));
        when(tickets.findClaimable(5L, agent.teamIds())).thenReturn(Optional.of(ticket));
        assertThrows(OptimisticLockConflictException.class, () -> service.claim(agent, 5L, 9, 1L));
        assertThrows(BusinessException.class, () -> service.claim(agent, 5L, 0, 2L));
        verify(tickets, never()).saveAndFlush(any());
        verifyNoInteractions(history, events);
    }
}
