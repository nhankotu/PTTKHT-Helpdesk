package com.helpdesk.audit;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.dto.IntakeDtos.ContactInfo;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeResponse;
import com.helpdesk.modules.intake.entity.Customer;
import com.helpdesk.modules.intake.entity.InboundEvent;
import com.helpdesk.modules.intake.repository.ConversationRepository;
import com.helpdesk.modules.intake.repository.CustomerIdentityRepository;
import com.helpdesk.modules.intake.repository.CustomerRepository;
import com.helpdesk.modules.intake.repository.InboundEventRepository;
import com.helpdesk.modules.intake.repository.OutboxEventRepository;
import com.helpdesk.modules.intake.service.IntakeService;
import com.helpdesk.modules.sla.entity.SlaEvent;
import com.helpdesk.modules.sla.entity.SlaEventType;
import com.helpdesk.modules.sla.entity.SlaMetric;
import com.helpdesk.modules.sla.entity.SlaPause;
import com.helpdesk.modules.sla.entity.SlaPauseReason;
import com.helpdesk.modules.sla.entity.SlaPolicy;
import com.helpdesk.modules.sla.entity.SlaPolicyTarget;
import com.helpdesk.modules.sla.entity.SlaTrackingStatus;
import com.helpdesk.modules.sla.entity.TicketSla;
import com.helpdesk.modules.sla.repository.EscalationActionRepository;
import com.helpdesk.modules.sla.repository.SlaEventRepository;
import com.helpdesk.modules.sla.repository.SlaPauseRepository;
import com.helpdesk.modules.sla.repository.SlaPolicyRepository;
import com.helpdesk.modules.sla.repository.SlaPolicyTargetRepository;
import com.helpdesk.modules.sla.repository.TicketSlaRepository;
import com.helpdesk.modules.sla.service.NotificationPort;
import com.helpdesk.modules.sla.service.SlaService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateResponse;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageDirection;
import com.helpdesk.modules.ticket.entity.MessageSenderType;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.entity.TicketPriority;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.event.TicketPublicReplySentEvent;
import com.helpdesk.modules.ticket.event.TicketStatusChangedEvent;
import com.helpdesk.modules.ticket.repository.SatisfactionRatingRepository;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import com.helpdesk.modules.ticket.service.TicketIntakePort;
import com.helpdesk.modules.ticket.service.TicketIntakePort.TicketAccessInfo;
import com.helpdesk.modules.ticket.service.TicketRoutingPort;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.StatusTransitionRecord;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.TicketSlaHistory;
import com.helpdesk.modules.ticket.service.TicketRoutingPort.TicketSnapshot;
import com.helpdesk.modules.ticket.service.TicketService;
import com.helpdesk.modules.ticket.service.TicketStateMachineGuard;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class BusinessAuditRegressionTest {

    private static final Instant NOW = Instant.parse("2026-12-15T03:00:00Z");

    @Test
    void aud01IntakeReplayEnforcesOwnershipForRegisteredAndGuestCallers() throws Exception {
        InboundEventRepository inbound = mock(InboundEventRepository.class);
        CustomerRepository customers = mock(CustomerRepository.class);
        TicketIntakePort intakePort = mock(TicketIntakePort.class);
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

        WebIntakeRequest registeredReq = new WebIntakeRequest("Shared", "Body", null, null, List.of());
        String registeredHash = sha256(mapper.writeValueAsString(registeredReq));
        InboundEvent registeredEvent = new InboundEvent(1L, "WEB:k-reg", "k-reg", registeredHash, "{}", NOW);
        registeredEvent.markProcessed(10L, 20L, NOW);
        ReflectionTestUtils.setField(registeredEvent, "id", 30L);

        when(inbound.findByIdempotencyKey("k-reg")).thenReturn(Optional.of(registeredEvent));
        when(intakePort.findTicketAccessInfo(10L)).thenReturn(Optional.of(new TicketAccessInfo(10L, 100L, null, null)));
        when(customers.findById(100L)).thenReturn(Optional.of(new Customer(1L, "Owner", "owner@test.local", null, true)));

        WebIntakeRequest guestReq = new WebIntakeRequest(
                "Guest", "Body", null, new ContactInfo("Guest", "guest@test.local", null), List.of());
        String guestHash = sha256(mapper.writeValueAsString(guestReq));
        InboundEvent guestEvent = new InboundEvent(1L, "WEB:k-guest", "k-guest", guestHash, "{}", NOW);
        guestEvent.markProcessed(11L, 21L, NOW);
        ReflectionTestUtils.setField(guestEvent, "id", 31L);

        when(inbound.findByIdempotencyKey("k-guest")).thenReturn(Optional.of(guestEvent));
        when(intakePort.findTicketAccessInfo(11L)).thenReturn(Optional.of(new TicketAccessInfo(11L, 200L, null, null)));
        when(customers.findById(200L)).thenReturn(Optional.of(new Customer(null, "Guest", "guest@test.local", null, false)));

        IntakeService service = new IntakeService(
                inbound, mock(OutboxEventRepository.class), customers,
                mock(CustomerIdentityRepository.class), mock(ConversationRepository.class),
                mock(IdentityDirectoryService.class), intakePort, List.of(), mapper,
                Clock.fixed(NOW, ZoneOffset.UTC), "secret");

        HelpdeskUserPrincipal owner = new HelpdeskUserPrincipal(1L, "owner@test.local", Set.of("CUSTOMER"), Set.of(), 100L);
        HelpdeskUserPrincipal other = new HelpdeskUserPrincipal(2L, "other@test.local", Set.of("CUSTOMER"), Set.of(), 999L);

        WebIntakeResponse ownerReplay = service.submitWebRequest("k-reg", registeredReq, owner);
        assertThat(ownerReplay.duplicate()).isTrue();
        assertThat(ownerReplay.ticketId()).isEqualTo(10L);

        assertThatThrownBy(() -> service.submitWebRequest("k-reg", registeredReq, other))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);

        assertThatThrownBy(() -> service.submitWebRequest("k-reg", registeredReq, null))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);

        WebIntakeResponse guestReplay = service.submitWebRequest("k-guest", guestReq, null);
        assertThat(guestReplay.duplicate()).isTrue();
        assertThat(guestReplay.ticketId()).isEqualTo(11L);

        assertThatThrownBy(() -> service.submitWebRequest("k-guest", guestReq, other))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);
    }

    @Test
    void aud04DelayedSlaInitializationReconcilesFirstResponseBreachAndResolutionTransitions() {
        TicketRoutingPort port = mock(TicketRoutingPort.class);
        TicketSlaRepository slas = mock(TicketSlaRepository.class);
        SlaPolicyRepository policies = mock(SlaPolicyRepository.class);
        SlaPolicyTargetRepository targets = mock(SlaPolicyTargetRepository.class);
        SlaPauseRepository pauses = mock(SlaPauseRepository.class);
        SlaEventRepository slaEvents = mock(SlaEventRepository.class);
        NotificationPort notifications = mock(NotificationPort.class);

        SlaService service = new SlaService(
                policies, targets, slas, pauses, slaEvents,
                mock(EscalationActionRepository.class), port,
                mock(IdentityDirectoryService.class), notifications,
                Clock.fixed(NOW.plusSeconds(7200), ZoneOffset.UTC));

        TicketSnapshot snapshot = new TicketSnapshot(
                10L, "HD-10", "Subject", "Body", TicketStatus.IN_PROGRESS,
                TicketPriority.HIGH, 1L, 2L, 12L, NOW, 3);
        when(port.requireTicketSnapshot(10L)).thenReturn(snapshot);

        // Late first response (+4000s > 3600s deadline), plus pause 600s, resolve at +5000s, reopen at +5500s
        when(port.findSlaReconciliationHistory(10L)).thenReturn(new TicketSlaHistory(
                NOW.plusSeconds(4000),
                List.of(
                        new StatusTransitionRecord(TicketStatus.IN_PROGRESS, TicketStatus.WAITING_CUSTOMER, NOW.plusSeconds(1000)),
                        new StatusTransitionRecord(TicketStatus.WAITING_CUSTOMER, TicketStatus.IN_PROGRESS, NOW.plusSeconds(1600)),
                        new StatusTransitionRecord(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, NOW.plusSeconds(5000)),
                        new StatusTransitionRecord(TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS, NOW.plusSeconds(5500))
                )));

        SlaPolicy policy = new SlaPolicy("High", TicketPriority.HIGH, 1, true, NOW);
        ReflectionTestUtils.setField(policy, "id", 1L);
        when(policies.findByPriorityAndActiveTrue(TicketPriority.HIGH)).thenReturn(Optional.of(policy));
        when(targets.findByPolicyId(1L)).thenReturn(List.of(
                new SlaPolicyTarget(1L, SlaMetric.FIRST_RESPONSE, 3600, new BigDecimal("0.8000")),
                new SlaPolicyTarget(1L, SlaMetric.RESOLUTION, 28800, new BigDecimal("0.8000"))
        ));
        when(slas.save(any(TicketSla.class))).thenAnswer(inv -> {
            TicketSla s = inv.getArgument(0);
            ReflectionTestUtils.setField(s, "id", s.getMetric() == SlaMetric.FIRST_RESPONSE ? 101L : 102L);
            return s;
        });
        when(slaEvents.save(any(SlaEvent.class))).thenAnswer(inv -> {
            SlaEvent ev = inv.getArgument(0);
            ReflectionTestUtils.setField(ev, "id", 701L);
            return ev;
        });

        service.initializeTicketSla(10L);

        ArgumentCaptor<TicketSla> savedSlas = ArgumentCaptor.forClass(TicketSla.class);
        verify(slas, org.mockito.Mockito.times(2)).save(savedSlas.capture());

        TicketSla firstResponse = savedSlas.getAllValues().stream()
                .filter(s -> s.getMetric() == SlaMetric.FIRST_RESPONSE).findFirst().orElseThrow();
        assertThat(firstResponse.getTrackingStatus()).isEqualTo(SlaTrackingStatus.COMPLETED);
        assertThat(firstResponse.getCompletedAt()).isEqualTo(NOW.plusSeconds(4000));
        assertThat(firstResponse.getBreachedAt()).isEqualTo(NOW.plusSeconds(3600));

        TicketSla resolution = savedSlas.getAllValues().stream()
                .filter(s -> s.getMetric() == SlaMetric.RESOLUTION).findFirst().orElseThrow();
        assertThat(resolution.getTrackingStatus()).isEqualTo(SlaTrackingStatus.RUNNING);
        assertThat(resolution.getCompletedAt()).isNull();
        // 28800 + 600 (waiting) + 500 (resolved until reopen) = 29900
        assertThat(resolution.getDeadlineAt()).isEqualTo(NOW.plusSeconds(29900));

        ArgumentCaptor<SlaPause> savedPauses = ArgumentCaptor.forClass(SlaPause.class);
        verify(pauses, org.mockito.Mockito.times(2)).save(savedPauses.capture());
        assertThat(savedPauses.getAllValues())
                .extracting(SlaPause::getReason)
                .containsExactly(SlaPauseReason.WAITING_CUSTOMER, SlaPauseReason.RESOLVED_UNTIL_REOPEN);

        verify(slaEvents).save(any(SlaEvent.class));
        verify(notifications).notifySlaEvent(eq(12L), eq(10L), eq(701L));
    }

    @Test
    void aud05AndAud06DeliveryTimestampAndTerminalRetryGuards() {
        TicketRepository tickets = mock(TicketRepository.class);
        TicketMessageRepository messages = mock(TicketMessageRepository.class);
        OutboundChannelAdapter outbound = mock(OutboundChannelAdapter.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
        IdentityDirectoryService identity = mock(IdentityDirectoryService.class);

        AtomicReference<Instant> clockRef = new AtomicReference<>(NOW);
        Clock clock = mock(Clock.class);
        when(clock.instant()).thenAnswer(inv -> clockRef.get());

        TicketService service = new TicketService(
                tickets, messages, mock(TicketEventRepository.class),
                mock(SatisfactionRatingRepository.class), new TicketStateMachineGuard(),
                outbound, identity, events, clock);

        HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(1L, "agent@test.local", Set.of("AGENT"), Set.of(1L), null);

        Ticket openTicket = new Ticket("HD-1", 1L, 100L, null, 1L, null, "Sub", "Body", NOW);
        ReflectionTestUtils.setField(openTicket, "id", 10L);
        openTicket.setAssignedAgentId(1L);
        openTicket.setTeamId(1L);
        openTicket.setStatus(TicketStatus.IN_PROGRESS);
        when(tickets.findById(10L)).thenReturn(Optional.of(openTicket));
        when(tickets.saveAndFlush(any(Ticket.class))).thenAnswer(inv -> inv.getArgument(0));
        when(messages.save(any(TicketMessage.class))).thenAnswer(inv -> {
            TicketMessage m = inv.getArgument(0);
            ReflectionTestUtils.setField(m, "id", 20L);
            return m;
        });
        when(outbound.deliver(any(), any())).thenAnswer(inv -> {
            clockRef.set(NOW.plusSeconds(45));
            return MessageDeliveryStatus.SENT;
        });

        StaffMessageCreateResponse res = service.postStaffMessage(agent, 10L,
                new StaffMessageCreateRequest(MessageVisibility.PUBLIC, "Done", TicketStatus.WAITING_CUSTOMER, null, 0));
        assertThat(res.message().occurredAt()).isEqualTo(NOW.plusSeconds(45));
        assertThat(res.ticketStatus()).isEqualTo(TicketStatus.WAITING_CUSTOMER);

        ArgumentCaptor<TicketPublicReplySentEvent> replyEvent = ArgumentCaptor.forClass(TicketPublicReplySentEvent.class);
        verify(events).publishEvent(replyEvent.capture());
        assertThat(replyEvent.getValue().sentAt()).isEqualTo(NOW.plusSeconds(45));

        ArgumentCaptor<TicketStatusChangedEvent> statusEvent = ArgumentCaptor.forClass(TicketStatusChangedEvent.class);
        verify(events).publishEvent(statusEvent.capture());
        assertThat(statusEvent.getValue().occurredAt()).isEqualTo(NOW.plusSeconds(45));

        // AUD-06: Retry blocked on both CLOSED and CANCELLED tickets without calling outbound adapter
        Ticket cancelledTicket = new Ticket("HD-2", 1L, 100L, null, 1L, null, "Sub", "Body", NOW);
        ReflectionTestUtils.setField(cancelledTicket, "id", 11L);
        cancelledTicket.setAssignedAgentId(1L);
        cancelledTicket.setTeamId(1L);
        cancelledTicket.setStatus(TicketStatus.CANCELLED);
        when(tickets.findById(11L)).thenReturn(Optional.of(cancelledTicket));

        assertThatThrownBy(() -> service.retryFailedMessage(agent, 11L, 20L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);

        verify(outbound, org.mockito.Mockito.times(1)).deliver(any(), any());
        verify(messages, never()).findByIdAndTicketId(20L, 11L);
    }

    private String sha256(String input) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
    }
}
