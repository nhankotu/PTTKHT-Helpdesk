package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.ticket.entity.Attachment;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageDirection;
import com.helpdesk.modules.ticket.entity.MessageSenderType;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.repository.AttachmentRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import com.helpdesk.modules.ticket.service.AttachmentService.AttachmentDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AttachmentSecurityTest {

    @TempDir
    Path tempDir;

    @Mock private AttachmentRepository attachmentRepository;
    @Mock private TicketMessageRepository ticketMessageRepository;
    @Mock private TicketRepository ticketRepository;

    private AttachmentService attachmentService;
    private final Instant fixedNow = Instant.parse("2026-11-22T04:00:00Z");

    @BeforeEach
    void setUp() {
        attachmentService = new AttachmentService(
                attachmentRepository,
                ticketMessageRepository,
                ticketRepository,
                tempDir.toString(),
                Clock.fixed(fixedNow, ZoneOffset.UTC)
        );
    }

    @Test
    @DisplayName("ISS-05: Chặn upload .html và tệp giả mạo phần mở rộng / MIME không khớp")
    void blocksHtmlAndMismatchedMimeTypes() {
        Ticket ticket = createTicket(10L, 100L, 2L, 12L);
        TicketMessage msg = createMessage(50L, 10L, 5L, MessageSenderType.CUSTOMER, MessageVisibility.PUBLIC);

        when(ticketMessageRepository.findById(50L)).thenReturn(Optional.of(msg));
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));

        HelpdeskUserPrincipal owner = new HelpdeskUserPrincipal(5L, "cus@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        MockMultipartFile htmlFile = new MockMultipartFile("file", "xss.html", "text/html", "<script>1</script>".getBytes());
        MockMultipartFile mismatchedFile = new MockMultipartFile("file", "fake.png", "text/html", "<html/>".getBytes());

        assertThatThrownBy(() -> attachmentService.upload(owner, 50L, htmlFile))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        assertThatThrownBy(() -> attachmentService.upload(owner, 50L, mismatchedFile))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    @DisplayName("ISS-05: Chủ ticket upload PNG hợp lệ thành công; Customer đính kèm vào message của Agent bị chặn 403")
    void validPngSucceedsAndCustomerBlockedFromAgentMessage() {
        Ticket ticket = createTicket(10L, 100L, 2L, 12L);
        TicketMessage customerMsg = createMessage(50L, 10L, 5L, MessageSenderType.CUSTOMER, MessageVisibility.PUBLIC);
        TicketMessage agentMsg = createMessage(51L, 10L, 12L, MessageSenderType.AGENT, MessageVisibility.PUBLIC);

        when(ticketMessageRepository.findById(50L)).thenReturn(Optional.of(customerMsg));
        when(ticketMessageRepository.findById(51L)).thenReturn(Optional.of(agentMsg));
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(attachmentRepository.save(any(Attachment.class))).thenAnswer(inv -> {
            Attachment a = inv.getArgument(0);
            ReflectionTestUtils.setField(a, "id", 701L);
            return a;
        });

        HelpdeskUserPrincipal owner = new HelpdeskUserPrincipal(5L, "cus@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        MockMultipartFile pngFile = new MockMultipartFile("file", "screen.png", "image/png", new byte[]{1, 2, 3, 4});

        AttachmentDto dto = attachmentService.upload(owner, 50L, pngFile);
        assertThat(dto.id()).isEqualTo(701L);
        assertThat(dto.mimeType()).isEqualTo("image/png");

        assertThatThrownBy(() -> attachmentService.upload(owner, 51L, pngFile))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);
    }

    @Test
    @DisplayName("ISS-05: Agent ngoài nhóm bị chặn 403 khi upload hoặc download tệp đính kèm")
    void outsideAgentBlockedOnUploadAndDownload() {
        Ticket ticket = createTicket(10L, 100L, 2L, 12L);
        TicketMessage msg = createMessage(50L, 10L, 5L, MessageSenderType.CUSTOMER, MessageVisibility.PUBLIC);
        Attachment attachment = new Attachment(50L, "doc.pdf", "application/pdf", 128L, "k.pdf", fixedNow);
        ReflectionTestUtils.setField(attachment, "id", 800L);

        when(ticketMessageRepository.findById(50L)).thenReturn(Optional.of(msg));
        when(ticketRepository.findById(10L)).thenReturn(Optional.of(ticket));
        when(attachmentRepository.findById(800L)).thenReturn(Optional.of(attachment));

        HelpdeskUserPrincipal outsideAgent = new HelpdeskUserPrincipal(33L, "a33@ex.com", Set.of("AGENT"), Set.of(9L), null);
        MockMultipartFile pdfFile = new MockMultipartFile("file", "doc.pdf", "application/pdf", new byte[]{1, 2, 3});

        assertThatThrownBy(() -> attachmentService.upload(outsideAgent, 50L, pdfFile))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);

        assertThatThrownBy(() -> attachmentService.download(outsideAgent, 800L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);
    }

    private Ticket createTicket(Long id, Long customerId, Long teamId, Long agentId) {
        Ticket t = new Ticket("HD-2026-ATT01", 1L, customerId, null, 1L, 1L, "Test", "Body", fixedNow);
        t.setTeamId(teamId);
        t.setAssignedAgentId(agentId);
        ReflectionTestUtils.setField(t, "id", id);
        return t;
    }

    private TicketMessage createMessage(Long id, Long ticketId, Long senderUserId, MessageSenderType senderType, MessageVisibility visibility) {
        TicketMessage m = new TicketMessage(
                1L, ticketId, senderUserId, senderType, MessageDirection.INBOUND,
                visibility, false, null, "Body", MessageDeliveryStatus.DELIVERED, fixedNow
        );
        ReflectionTestUtils.setField(m, "id", id);
        return m;
    }
}
