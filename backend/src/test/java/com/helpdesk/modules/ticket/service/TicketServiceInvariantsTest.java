package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerMessageDto;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerReplyRequest;
import com.helpdesk.modules.ticket.event.CustomerRepliedEvent;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateResponse;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageDto;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StatusUpdateRequest;
import com.helpdesk.modules.ticket.entity.Attachment;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageDirection;
import com.helpdesk.modules.ticket.entity.MessageSenderType;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.event.TicketPublicReplySentEvent;
import com.helpdesk.modules.ticket.repository.AttachmentRepository;
import com.helpdesk.modules.ticket.repository.SatisfactionRatingRepository;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TicketServiceInvariantsTest {

    @Mock private TicketRepository ticketRepository;
    @Mock private TicketMessageRepository ticketMessageRepository;
    @Mock private TicketEventRepository ticketEventRepository;
    @Mock private SatisfactionRatingRepository satisfactionRatingRepository;
    @Mock private OutboundChannelAdapter outboundChannelAdapter;
    @Mock private IdentityDirectoryService identityDirectoryService;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private AttachmentRepository attachmentRepository;
    @Mock private ObjectProvider<AttachmentRepository> attachmentRepositoryProvider;

    private TicketService ticketService;
    private final Instant fixedNow = Instant.parse("2026-11-21T16:00:00Z");

    @BeforeEach
    void setUp() {
        lenient().when(attachmentRepositoryProvider.getIfAvailable()).thenReturn(attachmentRepository);
        ticketService = new TicketService(
                ticketRepository,
                ticketMessageRepository,
                ticketEventRepository,
                satisfactionRatingRepository,
                new TicketStateMachineGuard(),
                outboundChannelAdapter,
                identityDirectoryService,
                eventPublisher,
                Clock.fixed(fixedNow, ZoneOffset.UTC),
                attachmentRepositoryProvider,
                null
        );
    }

    @Test
    void departmentSupervisorCannotReadReplyOrTransferOutsideManagedTeams() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        var lead = new HelpdeskUserPrincipal(9L, "lead@example.org", Set.of("DEPARTMENT_SUPERVISOR"), Set.of(3L), null);
        assertThatThrownBy(() -> ticketService.getStaffTicketDetail(lead, 10L)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> ticketService.postStaffMessage(lead, 10L,
                new StaffMessageCreateRequest(MessageVisibility.PUBLIC, "Reply"))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> ticketService.transferTicket(lead, 10L,
                new com.helpdesk.modules.ticket.dto.StaffTicketDtos.TransferTicketRequest(1, 3L, null, "Move")))
                .isInstanceOf(BusinessException.class);
        verify(ticketRepository, never()).saveAndFlush(any());
        verify(ticketMessageRepository, never()).save(any());
    }

    @Test
    void customerReplyNotifiesAssignedAgentWithSavedMessage() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(ticketMessageRepository.save(any(TicketMessage.class))).thenAnswer(invocation -> {
            TicketMessage saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 42L);
            return saved;
        });
        var owner = new HelpdeskUserPrincipal(5L, "owner@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        ticketService.addCustomerReply(owner, 10L, new CustomerReplyRequest("Cảm ơn"));
        verify(eventPublisher).publishEvent(new CustomerRepliedEvent(10L, 12L, 42L));
    }

    @Test
    @DisplayName("Cách ly INTERNAL: Customer chỉ gọi truy vấn PUBLIC và bị chặn 403 nếu xem ticket người khác")
    void customerOnlySeesPublicMessagesAndOwnTickets() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(ticketMessageRepository.findPublicMessagesByTicketId(10L)).thenReturn(List.of());

        HelpdeskUserPrincipal owner = new HelpdeskUserPrincipal(5L, "owner@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        ticketService.listCustomerPublicMessages(owner, 10L);

        verify(ticketMessageRepository).findPublicMessagesByTicketId(10L);
        verify(ticketMessageRepository, never()).findByTicketIdOrderByOccurredAtAscIdAsc(any());

        HelpdeskUserPrincipal otherCustomer = new HelpdeskUserPrincipal(6L, "other@ex.com", Set.of("CUSTOMER"), Set.of(), 999L);
        assertThatThrownBy(() -> ticketService.listCustomerPublicMessages(otherCustomer, 10L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);
    }

    @Test
    void supervisorMayReadHandoffAcrossTeamsButOtherAgentsCannot() {
        var ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        var other = new HelpdeskUserPrincipal(13L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null);
        assertThatThrownBy(() -> ticketService.handoffTurns(other, 10L))
                .isInstanceOf(BusinessException.class);
        verify(ticketRepository, never()).handoffTurns(10L);
        var manager = new HelpdeskUserPrincipal(9L, "sup@ex.com", Set.of("SUPERVISOR"), Set.of(), null);
        ticketService.handoffTurns(manager, 10L);
        verify(ticketRepository).handoffTurns(10L);
    }

    @Test
    @DisplayName("Optimistic Locking: Cập nhật trạng thái với version cũ trả 409 OPTIMISTIC_LOCK_CONFLICT kèm currentVersion")
    void staleVersionThrows409Conflict() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 3);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));

        HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null);
        StatusUpdateRequest staleReq = new StatusUpdateRequest(2, TicketStatus.RESOLVED, "FIXED", null);

        assertThatThrownBy(() -> ticketService.updateStatus(agent, 10L, staleReq))
                .isInstanceOf(OptimisticLockConflictException.class)
                .satisfies(ex -> assertThat(((OptimisticLockConflictException) ex).getCurrentVersion()).isEqualTo(3));
    }

    @Test
    @DisplayName("UC03-E1: Khi gửi tin PUBLIC qua kênh lỗi (FAILED), KHÔNG đổi trạng thái và KHÔNG phát sự kiện FIRST_RESPONSE")
    void failedOutboundDeliveryDoesNotTransitionOrTriggerSla() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(ticketMessageRepository.save(any(TicketMessage.class))).thenAnswer(inv -> {
            TicketMessage msg = inv.getArgument(0);
            ReflectionTestUtils.setField(msg, "id", 55L);
            return msg;
        });
        when(outboundChannelAdapter.deliver(any(), any())).thenReturn(MessageDeliveryStatus.FAILED);

        HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null);
        StaffMessageCreateRequest req = new StaffMessageCreateRequest(
                MessageVisibility.PUBLIC, "Phản hồi lỗi mạng"
        );

        StaffMessageCreateResponse res = ticketService.postStaffMessage(agent, 10L, req);

        assertThat(res.message().deliveryStatus()).isEqualTo(MessageDeliveryStatus.FAILED);
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.IN_PROGRESS);
        verify(eventPublisher, never()).publishEvent(any(TicketPublicReplySentEvent.class));
    }

    @Test
    void internalNoteDoesNotChangeTicketOrTriggerDelivery() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(ticketMessageRepository.save(any(TicketMessage.class))).thenAnswer(inv -> inv.getArgument(0));
        HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null);
        var result = ticketService.postStaffMessage(agent, 10L,
                new StaffMessageCreateRequest(MessageVisibility.INTERNAL, "Ghi chú nội bộ"));
        assertThat(result.message().visibility()).isEqualTo(MessageVisibility.INTERNAL);
        assertThat(ticket.getStatus()).isEqualTo(TicketStatus.IN_PROGRESS);
        verify(outboundChannelAdapter, never()).deliver(any(), any());
        verify(eventPublisher, never()).publishEvent(any(TicketPublicReplySentEvent.class));
    }

    @Test
    @DisplayName("Admin không được gửi tin nhắn thay Agent")
    void adminCannotPostMessage() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        HelpdeskUserPrincipal admin = new HelpdeskUserPrincipal(1L, "admin@ex.com", Set.of("SUPERVISOR"), Set.of(), null);
        StaffMessageCreateRequest req = new StaffMessageCreateRequest(
                MessageVisibility.INTERNAL, "Admin kiểm tra xử lý"
        );

        assertThatThrownBy(() -> ticketService.postStaffMessage(admin, 10L, req))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    @DisplayName("ISS-10 & ISS-15: Danh sách message cho staff và customer trả kèm danh sách attachments theo batch")
    void messageListsIncludeBatchLoadedAttachments() {
        Ticket ticket = createTicket(10L, 100L, TicketStatus.IN_PROGRESS, 1);
        TicketMessage msg = new TicketMessage(
                1L, 10L, 5L, MessageSenderType.CUSTOMER, MessageDirection.INBOUND,
                MessageVisibility.PUBLIC, false, null, "Có đính kèm", MessageDeliveryStatus.DELIVERED, fixedNow
        );
        ReflectionTestUtils.setField(msg, "id", 77L);

        Attachment att = new Attachment(77L, "invoice.pdf", "application/pdf", 2048L, "key-1.pdf", fixedNow);
        ReflectionTestUtils.setField(att, "id", 901L);

        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(ticketMessageRepository.findByTicketIdOrderByOccurredAtAscIdAsc(10L)).thenReturn(List.of(msg));
        when(ticketMessageRepository.findPublicMessagesByTicketId(10L)).thenReturn(List.of(msg));
        when(attachmentRepository.findByMessageIdInOrderByCreatedAtAsc(List.of(77L))).thenReturn(List.of(att));

        HelpdeskUserPrincipal agent = new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null);
        List<StaffMessageDto> staffMsgs = ticketService.listStaffMessages(agent, 10L, null);
        assertThat(staffMsgs).hasSize(1);
        assertThat(staffMsgs.get(0).attachments()).hasSize(1);
        assertThat(staffMsgs.get(0).attachments().get(0).fileName()).isEqualTo("invoice.pdf");

        HelpdeskUserPrincipal customer = new HelpdeskUserPrincipal(5L, "owner@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        List<CustomerMessageDto> custMsgs = ticketService.listCustomerPublicMessages(customer, 10L);
        assertThat(custMsgs).hasSize(1);
        assertThat(custMsgs.get(0).attachments()).hasSize(1);
        assertThat(custMsgs.get(0).attachments().get(0).id()).isEqualTo(901L);
    }

    private Ticket createTicket(Long id, Long customerId, TicketStatus status, int version) {
        Ticket t = new Ticket("HD-2026-TEST01", 1L, customerId, null, 1L, 1L, "Test", "Body", fixedNow);
        t.setStatus(status);
        t.setTeamId(2L);
        t.setAssignedAgentId(12L);
        ReflectionTestUtils.setField(t, "id", id);
        ReflectionTestUtils.setField(t, "version", version);
        return t;
    }
}
