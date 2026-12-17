package com.helpdesk.audit;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeRequest;
import com.helpdesk.modules.intake.entity.InboundEvent;
import com.helpdesk.modules.intake.repository.*;
import com.helpdesk.modules.intake.service.IntakeService;
import com.helpdesk.modules.sla.entity.*;
import com.helpdesk.modules.sla.repository.*;
import com.helpdesk.modules.sla.service.NotificationPort;
import com.helpdesk.modules.sla.service.SlaService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.entity.*;
import com.helpdesk.modules.ticket.event.TicketPublicReplySentEvent;
import com.helpdesk.modules.ticket.event.TicketStatusChangedEvent;
import com.helpdesk.modules.ticket.repository.*;
import com.helpdesk.modules.ticket.service.*;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Contract-driven audit probes. Explicitly selected so known defects do not break the baseline. */
@Tag("business-audit")
class BusinessAuditRegressionProbe {
    private static final Instant NOW = Instant.parse("2026-12-15T03:00:00Z");
    private final TicketRepository tickets = mock(TicketRepository.class);
    private final TicketMessageRepository messages = mock(TicketMessageRepository.class);
    private final OutboundChannelAdapter outbound = mock(OutboundChannelAdapter.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final IdentityDirectoryService identity = mock(IdentityDirectoryService.class);
    private final HelpdeskUserPrincipal admin = new HelpdeskUserPrincipal(1L, "admin@test.local", Set.of("ADMIN"), Set.of(), null);

    private TicketService ticketService(Clock clock) {
        return new TicketService(tickets, messages, mock(TicketEventRepository.class),
                mock(SatisfactionRatingRepository.class), new TicketStateMachineGuard(), outbound, identity, events, clock);
    }

    private Ticket ticket(TicketStatus status) {
        Ticket t = new Ticket("HD-AUDIT", 1L, 100L, null, 1L, null, "Audit", "Body", NOW);
        ReflectionTestUtils.setField(t, "id", 10L);
        t.setStatus(status);
        when(tickets.findById(10L)).thenReturn(Optional.of(t));
        when(messages.save(any())).thenAnswer(inv -> {
            TicketMessage m = inv.getArgument(0);
            ReflectionTestUtils.setField(m, "id", 20L);
            return m;
        });
        return t;
    }

    @Test
    void replayOfAnotherCustomersIntakeMustNotDiscloseTheirTicket() throws Exception {
        InboundEventRepository inbound = mock(InboundEventRepository.class);
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
        WebIntakeRequest request = new WebIntakeRequest("Shared subject", "Shared body", null, null, List.of());
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(mapper.writeValueAsString(request).getBytes(StandardCharsets.UTF_8)));
        InboundEvent existing = new InboundEvent(1L, "WEB:shared-key", "shared-key", hash, "{}", NOW);
        existing.markProcessed(10L, 20L, NOW);
        ReflectionTestUtils.setField(existing, "id", 30L);
        when(inbound.findByIdempotencyKey("shared-key")).thenReturn(Optional.of(existing));
        IntakeService service = new IntakeService(inbound, mock(OutboxEventRepository.class), mock(CustomerRepository.class),
                mock(CustomerIdentityRepository.class), mock(ConversationRepository.class), identity,
                mock(TicketIntakePort.class), List.of(), mapper, Clock.fixed(NOW, ZoneOffset.UTC), "audit-secret");
        HelpdeskUserPrincipal other = new HelpdeskUserPrincipal(2L, "other@test.local", Set.of("CUSTOMER"), Set.of(), 999L);
        assertThatThrownBy(() -> service.submitWebRequest("shared-key", request, other))
                .as("Replay must enforce the same ownership guarantee as GET intake status")
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void successfulReplyMustUseActualDeliveryTimeForSla() {
        ticket(TicketStatus.IN_PROGRESS);
        Clock clock = mock(Clock.class);
        when(clock.instant()).thenReturn(NOW);
        when(outbound.deliver(any(), any())).thenAnswer(inv -> {
            when(clock.instant()).thenReturn(NOW.plusSeconds(30));
            return MessageDeliveryStatus.SENT;
        });
        ticketService(clock).postStaffMessage(admin, 10L,
                new StaffMessageCreateRequest(MessageVisibility.PUBLIC, "Reply", null, null, null));
        ArgumentCaptor<TicketPublicReplySentEvent> event = ArgumentCaptor.forClass(TicketPublicReplySentEvent.class);
        verify(events).publishEvent(event.capture());
        assertThat(event.getValue().sentAt()).isEqualTo(NOW.plusSeconds(30));
    }

    @Test
    void retryMustNotSendMessagesOnClosedTicket() {
        ticket(TicketStatus.CLOSED);
        TicketMessage failed = new TicketMessage(1L, 10L, 1L, MessageSenderType.AGENT,
                MessageDirection.OUTBOUND, MessageVisibility.PUBLIC, false, null, "Old reply", MessageDeliveryStatus.FAILED, NOW);
        when(messages.findByIdAndTicketId(20L, 10L)).thenReturn(Optional.of(failed));
        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.SENT);
        assertThatThrownBy(() -> ticketService(Clock.fixed(NOW, ZoneOffset.UTC)).retryFailedMessage(admin, 10L, 20L))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void inFlightTicketChangeMustNotLoseSuccessfulDeliveryResult() {
        Ticket t = ticket(TicketStatus.IN_PROGRESS);
        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any())).thenAnswer(inv -> new SimpleTransactionStatus());
        ObjectProvider<PlatformTransactionManager> txProvider = mock(ObjectProvider.class);
        when(txProvider.getIfAvailable()).thenReturn(txManager);

        when(outbound.deliver(any(), any())).thenAnswer(inv -> {
            ReflectionTestUtils.setField(t, "version", 1);
            return MessageDeliveryStatus.SENT;
        });

        TicketService service = new TicketService(
                tickets, messages, mock(TicketEventRepository.class),
                mock(SatisfactionRatingRepository.class), new TicketStateMachineGuard(),
                outbound, identity, events, Clock.fixed(NOW, ZoneOffset.UTC), null, txProvider);

        assertThatThrownBy(() -> service.postStaffMessage(admin, 10L,
                new StaffMessageCreateRequest(MessageVisibility.PUBLIC, "Reply already delivered", TicketStatus.WAITING_CUSTOMER, null, 0)))
                .isInstanceOf(OptimisticLockConflictException.class)
                .satisfies(ex -> {
                    OptimisticLockConflictException conflict = (OptimisticLockConflictException) ex;
                    assertThat(conflict.getCurrentVersion()).isEqualTo(1);
                    assertThat(conflict.getProperties()).containsEntry("messageDelivered", true);
                    assertThat(conflict.getProperties()).containsEntry("deliveryStatus", "SENT");
                });

        verify(txManager, times(2)).commit(any());
        verify(txManager, times(1)).rollback(any());
        verify(events).publishEvent(any(TicketPublicReplySentEvent.class));
        ArgumentCaptor<TicketMessage> savedMsg = ArgumentCaptor.forClass(TicketMessage.class);
        verify(messages, times(2)).save(savedMsg.capture());
        assertThat(savedMsg.getValue().getDeliveryStatus()).isEqualTo(MessageDeliveryStatus.SENT);
    }

    @Test
    void delayedSlaInitializationMustHonorCancellationAlreadyCommitted() {
        assertDelayedInitialization(TicketStatus.CANCELLED, SlaTrackingStatus.CANCELLED);
    }

    @Test
    void delayedSlaInitializationMustHonorWaitingCustomerAlreadyCommitted() {
        assertDelayedInitialization(TicketStatus.WAITING_CUSTOMER, SlaTrackingStatus.PAUSED);
    }

    private void assertDelayedInitialization(TicketStatus status, SlaTrackingStatus expected) {
        TicketRoutingPort port = mock(TicketRoutingPort.class);
        TicketSlaRepository slas = mock(TicketSlaRepository.class);
        SlaPolicyRepository policies = mock(SlaPolicyRepository.class);
        SlaPolicyTargetRepository targets = mock(SlaPolicyTargetRepository.class);
        SlaService service = new SlaService(policies, targets, slas, mock(SlaPauseRepository.class),
                mock(SlaEventRepository.class), mock(EscalationActionRepository.class), port, identity,
                mock(NotificationPort.class), Clock.fixed(NOW.plusSeconds(5), ZoneOffset.UTC));
        when(port.requireTicketSnapshot(10L)).thenReturn(new TicketRoutingPort.TicketSnapshot(
                10L, "HD-AUDIT", "Audit", "Body", status, TicketPriority.NORMAL, null, null, null, NOW, 1));
        SlaPolicy policy = new SlaPolicy("Normal", TicketPriority.NORMAL, 1, true, NOW);
        ReflectionTestUtils.setField(policy, "id", 1L);
        when(policies.findByPriorityAndActiveTrue(TicketPriority.NORMAL)).thenReturn(Optional.of(policy));
        when(targets.findByPolicyId(1L)).thenReturn(List.of(new SlaPolicyTarget(
                1L, SlaMetric.RESOLUTION, 3600, new BigDecimal("0.8"))));
        // The status event is committed before the asynchronous TicketCreated consumer initializes SLA.
        service.onTicketStatusChanged(new TicketStatusChangedEvent(10L, TicketStatus.IN_PROGRESS, status, NOW.plusSeconds(1)));
        service.initializeTicketSla(10L);
        ArgumentCaptor<TicketSla> created = ArgumentCaptor.forClass(TicketSla.class);
        verify(slas).save(created.capture());
        assertThat(created.getValue().getTrackingStatus()).isEqualTo(expected);
    }
}
