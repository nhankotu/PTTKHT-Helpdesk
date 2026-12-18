package com.helpdesk.modules.ticket.service;

import com.helpdesk.common.dto.PageResponse;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.exception.OptimisticLockConflictException;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.entity.AppUser;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.AttachmentSummaryDto;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CsatResponse;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CsatSubmitRequest;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CsatSummaryDto;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerCloseRequest;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerMessageDto;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerReopenRequest;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerReplyRequest;
import com.helpdesk.modules.ticket.dto.CustomerTicketDtos.CustomerTicketDetailDto;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.MetadataUpdateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateResponse;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageDto;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffTicketDetailDto;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StatusUpdateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.TicketEventDto;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.TransferTicketRequest;
import com.helpdesk.modules.ticket.entity.Attachment;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageDirection;
import com.helpdesk.modules.ticket.entity.MessageSenderType;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.SatisfactionRating;
import com.helpdesk.modules.ticket.entity.Ticket;
import com.helpdesk.modules.ticket.entity.TicketEvent;
import com.helpdesk.modules.ticket.entity.TicketEventAction;
import com.helpdesk.modules.ticket.entity.TicketMessage;
import com.helpdesk.modules.ticket.entity.TicketPriority;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.event.TicketPublicReplySentEvent;
import com.helpdesk.modules.ticket.event.TicketStatusChangedEvent;
import com.helpdesk.modules.ticket.repository.AttachmentRepository;
import com.helpdesk.modules.ticket.repository.SatisfactionRatingRepository;
import com.helpdesk.modules.ticket.repository.TicketEventRepository;
import com.helpdesk.modules.ticket.repository.TicketMessageRepository;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;

@Service
public class TicketService implements TicketIntakePort {

    private final TicketRepository ticketRepository;
    private final TicketMessageRepository ticketMessageRepository;
    private final TicketEventRepository ticketEventRepository;
    private final SatisfactionRatingRepository satisfactionRatingRepository;
    private final TicketStateMachineGuard stateMachineGuard;
    private final OutboundChannelAdapter outboundChannelAdapter;
    private final IdentityDirectoryService identityDirectoryService;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;
    private final ObjectProvider<AttachmentRepository> attachmentRepositoryProvider;
    private final ObjectProvider<PlatformTransactionManager> transactionManagerProvider;

    public TicketService(
            TicketRepository ticketRepository,
            TicketMessageRepository ticketMessageRepository,
            TicketEventRepository ticketEventRepository,
            SatisfactionRatingRepository satisfactionRatingRepository,
            TicketStateMachineGuard stateMachineGuard,
            OutboundChannelAdapter outboundChannelAdapter,
            IdentityDirectoryService identityDirectoryService,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this(
                ticketRepository,
                ticketMessageRepository,
                ticketEventRepository,
                satisfactionRatingRepository,
                stateMachineGuard,
                outboundChannelAdapter,
                identityDirectoryService,
                eventPublisher,
                clock,
                null,
                null
        );
    }

    @Autowired
    public TicketService(
            TicketRepository ticketRepository,
            TicketMessageRepository ticketMessageRepository,
            TicketEventRepository ticketEventRepository,
            SatisfactionRatingRepository satisfactionRatingRepository,
            TicketStateMachineGuard stateMachineGuard,
            OutboundChannelAdapter outboundChannelAdapter,
            IdentityDirectoryService identityDirectoryService,
            ApplicationEventPublisher eventPublisher,
            Clock clock,
            ObjectProvider<AttachmentRepository> attachmentRepositoryProvider,
            ObjectProvider<PlatformTransactionManager> transactionManagerProvider
    ) {
        this.ticketRepository = ticketRepository;
        this.ticketMessageRepository = ticketMessageRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.satisfactionRatingRepository = satisfactionRatingRepository;
        this.stateMachineGuard = stateMachineGuard;
        this.outboundChannelAdapter = outboundChannelAdapter;
        this.identityDirectoryService = identityDirectoryService;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
        this.attachmentRepositoryProvider = attachmentRepositoryProvider;
        this.transactionManagerProvider = transactionManagerProvider;
    }

    // =========================================================================
    // PORT FOR INTAKE MODULE (UC01 - UC02)
    // =========================================================================

    @Override
    @Transactional
    public IntakeTicketResult ingestInboundMessage(IntakeTicketCommand cmd) {
        Instant now = cmd.occurredAt() != null ? cmd.occurredAt() : Instant.now(clock);

        if (cmd.externalMessageId() != null) {
            Optional<TicketMessage> existingMsg = ticketMessageRepository
                    .findByConversationIdAndExternalMessageId(cmd.conversationId(), cmd.externalMessageId());
            if (existingMsg.isPresent()) {
                TicketMessage msg = existingMsg.get();
                Ticket existingTicket = ticketRepository.findById(msg.getTicketId())
                        .orElseThrow(() -> BusinessException.notFound("Ticket", msg.getTicketId()));
                return new IntakeTicketResult(existingTicket.getId(), existingTicket.getTicketCode(), msg.getId(), false);
            }
        }

        Optional<Ticket> latestTicketOpt = ticketRepository.findFirstByConversationIdOrderByCreatedAtDesc(cmd.conversationId());
        Ticket ticket;
        boolean createdNew;

        if (latestTicketOpt.isEmpty() || latestTicketOpt.get().getStatus().isTerminal()) {
            Long parentId = latestTicketOpt
                    .filter(t -> t.getStatus() == TicketStatus.CLOSED)
                    .map(Ticket::getId)
                    .orElse(null);

            ticket = new Ticket(
                    generateTicketCode(now),
                    cmd.conversationId(),
                    cmd.customerId(),
                    parentId,
                    cmd.channelId(),
                    cmd.categoryId(),
                    cmd.subject(),
                    cmd.body(),
                    now
            );
            ticket = ticketRepository.save(ticket);
            recordEvent(ticket.getId(), null, TicketEventAction.CREATED, "status", null, TicketStatus.NEW.name(), "Tiếp nhận từ kênh", now);
            createdNew = true;
        } else {
            ticket = latestTicketOpt.get();
            createdNew = false;
            if (ticket.getStatus() == TicketStatus.WAITING_CUSTOMER || ticket.getStatus() == TicketStatus.RESOLVED) {
                TicketStatus oldStatus = ticket.getStatus();
                ticket.setStatus(TicketStatus.IN_PROGRESS);
                ticketRepository.save(ticket);
                TicketEventAction action = oldStatus == TicketStatus.RESOLVED ? TicketEventAction.REOPENED : TicketEventAction.STATUS_CHANGE;
                recordEvent(ticket.getId(), null, action, "status", oldStatus.name(), TicketStatus.IN_PROGRESS.name(), "Khách hàng phản hồi mới", now);
                eventPublisher.publishEvent(new TicketStatusChangedEvent(ticket.getId(), oldStatus, TicketStatus.IN_PROGRESS, now));
            }
        }

        TicketMessage message = new TicketMessage(
                cmd.conversationId(),
                ticket.getId(),
                null,
                MessageSenderType.CUSTOMER,
                MessageDirection.INBOUND,
                MessageVisibility.PUBLIC,
                false,
                cmd.externalMessageId(),
                cmd.body(),
                MessageDeliveryStatus.DELIVERED,
                now
        );
        message = ticketMessageRepository.save(message);

        return new IntakeTicketResult(ticket.getId(), ticket.getTicketCode(), message.getId(), createdNew);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<TicketAccessInfo> findTicketAccessInfo(Long ticketId) {
        if (ticketId == null) {
            return Optional.empty();
        }
        return ticketRepository.findById(ticketId)
                .map(t -> new TicketAccessInfo(t.getId(), t.getCustomerId(), t.getTeamId(), t.getAssignedAgentId()));
    }

    // =========================================================================
    // CUSTOMER PORTAL (UC03 — STRICTLY PUBLIC & OWNERSHIP-CHECKED)
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<CustomerTicketDetailDto> listCustomerTickets(
            HelpdeskUserPrincipal principal,
            TicketStatus status,
            Pageable pageable
    ) {
        Long customerId = requireCustomerId(principal);
        Page<Ticket> page = (status != null)
                ? ticketRepository.findByCustomerIdAndStatusOrderByCreatedAtDesc(customerId, status, pageable)
                : ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId, pageable);

        List<Ticket> tickets = page.getContent();
        Map<Long, String> agentNames = loadUserNames(tickets.stream()
                .map(Ticket::getAssignedAgentId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        List<Long> ticketIds = tickets.stream().map(Ticket::getId).toList();
        Map<Long, SatisfactionRating> ratingsByTicketId = ticketIds.isEmpty()
                ? Map.of()
                : satisfactionRatingRepository.findByTicketIdIn(ticketIds).stream()
                        .collect(Collectors.toMap(SatisfactionRating::getTicketId, r -> r, (a, b) -> a));

        return PageResponse.from(page.map(t -> toCustomerDetailDto(
                t,
                t.getAssignedAgentId() != null ? agentNames.get(t.getAssignedAgentId()) : null,
                Optional.ofNullable(ratingsByTicketId.get(t.getId()))
        )));
    }

    @Transactional(readOnly = true)
    public CustomerTicketDetailDto getCustomerTicketDetail(HelpdeskUserPrincipal principal, Long ticketId) {
        Ticket ticket = requireOwnedCustomerTicket(principal, ticketId);
        return toCustomerDetailDto(ticket);
    }

    @Transactional(readOnly = true)
    public List<CustomerMessageDto> listCustomerPublicMessages(HelpdeskUserPrincipal principal, Long ticketId) {
        requireOwnedCustomerTicket(principal, ticketId);
        List<TicketMessage> messages = ticketMessageRepository.findPublicMessagesByTicketId(ticketId);
        Map<Long, String> senderNames = loadUserNames(messages.stream()
                .map(TicketMessage::getSenderUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        Map<Long, List<AttachmentSummaryDto>> attachmentsByMessageId = loadAttachmentsByMessageIds(
                messages.stream().map(TicketMessage::getId).toList());
        return messages.stream()
                .map(m -> toCustomerMessageDto(m, senderNames, attachmentsByMessageId))
                .toList();
    }

    @Transactional
    public CustomerMessageDto addCustomerReply(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            CustomerReplyRequest request
    ) {
        Ticket ticket = requireOwnedCustomerTicket(principal, ticketId);
        if (ticket.getStatus().isTerminal()) {
            throw BusinessException.unprocessable(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Ticket đã đóng hoặc hủy, vui lòng tạo yêu cầu hỗ trợ mới."
            );
        }

        Instant now = Instant.now(clock);
        if (ticket.getStatus() == TicketStatus.WAITING_CUSTOMER || ticket.getStatus() == TicketStatus.RESOLVED) {
            TicketStatus oldStatus = ticket.getStatus();
            ticket.setStatus(TicketStatus.IN_PROGRESS);
            ticketRepository.save(ticket);
            TicketEventAction action = oldStatus == TicketStatus.RESOLVED ? TicketEventAction.REOPENED : TicketEventAction.STATUS_CHANGE;
            recordEvent(ticket.getId(), principal.userId(), action, "status", oldStatus.name(), TicketStatus.IN_PROGRESS.name(), "Khách hàng bổ sung thông tin", now);
            eventPublisher.publishEvent(new TicketStatusChangedEvent(ticket.getId(), oldStatus, TicketStatus.IN_PROGRESS, now));
        }

        TicketMessage message = new TicketMessage(
                ticket.getConversationId(),
                ticket.getId(),
                principal.userId(),
                MessageSenderType.CUSTOMER,
                MessageDirection.INBOUND,
                MessageVisibility.PUBLIC,
                false,
                null,
                request.body().trim(),
                MessageDeliveryStatus.DELIVERED,
                now
        );
        return toCustomerMessageDto(ticketMessageRepository.save(message));
    }

    @Transactional
    public CustomerTicketDetailDto confirmCloseByCustomer(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            CustomerCloseRequest request
    ) {
        Ticket ticket = requireOwnedCustomerTicket(principal, ticketId);
        verifyVersion(ticket, request.version());
        stateMachineGuard.validateTransition(ticket.getStatus(), TicketStatus.CLOSED, null, null);

        Instant now = Instant.now(clock);
        TicketStatus oldStatus = ticket.getStatus();
        ticket.setStatus(TicketStatus.CLOSED);
        ticket.setClosedAt(now);
        Ticket saved = ticketRepository.saveAndFlush(ticket);
        recordEvent(saved.getId(), principal.userId(), TicketEventAction.STATUS_CHANGE, "status", oldStatus.name(), TicketStatus.CLOSED.name(), "Khách hàng xác nhận đóng ticket", now);
        eventPublisher.publishEvent(new TicketStatusChangedEvent(saved.getId(), oldStatus, TicketStatus.CLOSED, now));
        return toCustomerDetailDto(saved);
    }

    @Transactional
    public CustomerTicketDetailDto reopenByCustomer(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            CustomerReopenRequest request
    ) {
        Ticket ticket = requireOwnedCustomerTicket(principal, ticketId);
        verifyVersion(ticket, request.version());
        if (ticket.getStatus() != TicketStatus.RESOLVED) {
            throw BusinessException.unprocessable(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể mở lại ticket đang ở trạng thái RESOLVED."
            );
        }

        Instant now = Instant.now(clock);
        ticket.setStatus(TicketStatus.IN_PROGRESS);
        Ticket saved = ticketRepository.saveAndFlush(ticket);
        recordEvent(saved.getId(), principal.userId(), TicketEventAction.REOPENED, "status", TicketStatus.RESOLVED.name(), TicketStatus.IN_PROGRESS.name(), request.reason().trim(), now);
        eventPublisher.publishEvent(new TicketStatusChangedEvent(saved.getId(), TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS, now));
        return toCustomerDetailDto(saved);
    }

    @Transactional
    public CsatResponse submitCsat(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            CsatSubmitRequest request
    ) {
        Ticket ticket = requireOwnedCustomerTicket(principal, ticketId);
        if (ticket.getStatus() != TicketStatus.RESOLVED && ticket.getStatus() != TicketStatus.CLOSED) {
            throw BusinessException.unprocessable(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể đánh giá CSAT khi ticket đã ở trạng thái RESOLVED hoặc CLOSED."
            );
        }

        Instant now = Instant.now(clock);
        SatisfactionRating rating = satisfactionRatingRepository.findByTicketId(ticketId)
                .orElseGet(() -> new SatisfactionRating(ticketId, ticket.getCustomerId(), now));
        if (rating.getSubmittedAt() != null) {
            throw BusinessException.conflict(ErrorCode.DUPLICATE_RESOURCE, "Bạn đã gửi đánh giá CSAT cho ticket này.");
        }

        rating.submit(request.score().byteValue(), request.comment(), now);
        SatisfactionRating saved = satisfactionRatingRepository.save(rating);
        return new CsatResponse(saved.getTicketId(), saved.getScore().intValue(), saved.getComment(), saved.getSubmittedAt());
    }

    // =========================================================================
    // STAFF WORKSPACE (UC03 — AGENT, SUPERVISOR, ADMIN)
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<StaffTicketDetailDto> searchStaffTickets(
            HelpdeskUserPrincipal principal,
            TicketStatus status,
            TicketPriority priority,
            Long categoryId,
            Long teamId,
            Long assignedAgentId,
            boolean unassignedOnly,
            String keyword,
            Pageable pageable
    ) {
        boolean supervisor = principal.hasRole("SUPERVISOR");
        Collection<Long> allowedTeams = principal.teamIds().isEmpty() ? List.of(-1L) : principal.teamIds();
        String trimmedKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;

        Page<Ticket> page = ticketRepository.searchStaffTickets(
                status, priority, categoryId, teamId, assignedAgentId, unassignedOnly,
                trimmedKeyword, supervisor, principal.userId(), allowedTeams, pageable
        );
        return PageResponse.from(page.map(this::toStaffDetailDto));
    }

    @Transactional(readOnly = true)
    public StaffTicketDetailDto getStaffTicketDetail(HelpdeskUserPrincipal principal, Long ticketId) {
        Ticket ticket = requireAccessibleStaffTicket(principal, ticketId);
        return toStaffDetailDto(ticket);
    }

    @Transactional(readOnly = true)
    public List<StaffMessageDto> listStaffMessages(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            MessageVisibility visibilityFilter
    ) {
        requireAccessibleStaffTicket(principal, ticketId);
        List<TicketMessage> messages = (visibilityFilter == null)
                ? ticketMessageRepository.findByTicketIdOrderByOccurredAtAscIdAsc(ticketId)
                : ticketMessageRepository.findByTicketIdAndVisibilityOrderByOccurredAtAscIdAsc(ticketId, visibilityFilter);
        Map<Long, String> senderNames = loadUserNames(messages.stream()
                .map(TicketMessage::getSenderUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
        Map<Long, List<AttachmentSummaryDto>> attachmentsByMessageId = loadAttachmentsByMessageIds(
                messages.stream().map(TicketMessage::getId).toList());
        return messages.stream()
                .map(m -> toStaffMessageDto(m, senderNames, attachmentsByMessageId))
                .toList();
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public StaffMessageCreateResponse postStaffMessage(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            StaffMessageCreateRequest request
    ) {
        if (request.visibility() == MessageVisibility.INTERNAL && request.targetStatus() != null) {
            throw BusinessException.unprocessable(
                    ErrorCode.VALIDATION_ERROR,
                    "Ghi chú nội bộ không được đồng thời đổi trạng thái ticket."
            );
        }

        Instant attemptAt = Instant.now(clock);
        MessageSenderType senderType = MessageSenderType.AGENT;

        record PreparedOutbound(Ticket ticket, TicketMessage message, boolean wantsStatusChange) {
        }
        record DeliveryCommitResult(TicketMessage message, TicketStatus ticketStatus, int ticketVersion) {
        }

        // TX1: kiểm tra quyền, optimistic lock, state machine và lưu PENDING/INTERNAL trước khi gọi kênh ngoài
        PreparedOutbound prepared = executeInRequiresNew(() -> {
            Ticket ticket = requireAssignedAgentTicket(principal, ticketId);
            if (ticket.getStatus().isTerminal()) {
                throw BusinessException.unprocessable(
                        ErrorCode.INVALID_STATE_TRANSITION,
                        "Không thể thêm tin nhắn vào ticket đã đóng hoặc đã hủy."
                );
            }

            boolean wantsStatusChange = request.targetStatus() != null && request.targetStatus() != ticket.getStatus();
            if (wantsStatusChange) {
                if (request.version() == null) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR,
                            "Bắt buộc truyền version khi đổi trạng thái ticket.");
                }
                verifyVersion(ticket, request.version());
                stateMachineGuard.validateTransition(ticket.getStatus(), request.targetStatus(), request.resolutionCode(), null);
            }

            if (request.visibility() == MessageVisibility.INTERNAL) {
                TicketMessage internalNote = new TicketMessage(
                        ticket.getConversationId(),
                        ticket.getId(),
                        principal.userId(),
                        senderType,
                        MessageDirection.INTERNAL,
                        MessageVisibility.INTERNAL,
                        false,
                        null,
                        request.body().trim(),
                        MessageDeliveryStatus.SENT,
                        attemptAt
                );
                internalNote = ticketMessageRepository.save(internalNote);
                return new PreparedOutbound(ticket, internalNote, false);
            }

            TicketMessage outbound = new TicketMessage(
                    ticket.getConversationId(),
                    ticket.getId(),
                    principal.userId(),
                    senderType,
                    MessageDirection.OUTBOUND,
                    MessageVisibility.PUBLIC,
                    false,
                    null,
                    request.body().trim(),
                    MessageDeliveryStatus.PENDING,
                    attemptAt
            );
            outbound = ticketMessageRepository.save(outbound);
            return new PreparedOutbound(ticket, outbound, wantsStatusChange);
        });

        if (request.visibility() == MessageVisibility.INTERNAL) {
            return new StaffMessageCreateResponse(
                    toStaffMessageDto(prepared.message()),
                    prepared.ticket().getStatus(),
                    prepared.ticket().getVersion()
            );
        }

        // Gọi kênh ngoài NGOÀI transaction DB để không giữ connection pool
        MessageDeliveryStatus deliveryStatus;
        try {
            deliveryStatus = outboundChannelAdapter.deliver(prepared.ticket(), prepared.message());
        } catch (RuntimeException ex) {
            markDeliveryFailed(prepared.message());
            throw ex;
        }
        MessageDeliveryStatus finalDeliveryStatus = deliveryStatus != null ? deliveryStatus : MessageDeliveryStatus.FAILED;
        Instant deliveredAt = Instant.now(clock);
        boolean deliverySucceeded = finalDeliveryStatus == MessageDeliveryStatus.SENT
                || finalDeliveryStatus == MessageDeliveryStatus.DELIVERED;

        // TX2: commit độc lập kết quả delivery và FIRST_RESPONSE SLA trước khi thử đổi trạng thái ticket
        DeliveryCommitResult committed = executeInRequiresNew(() -> {
            TicketMessage outbound = reloadOrFallback(prepared.message());
            outbound.setDeliveryStatus(finalDeliveryStatus);
            if (deliverySucceeded) {
                outbound.setOccurredAt(deliveredAt);
            }
            outbound = ticketMessageRepository.save(outbound);

            Ticket currentTicket = ticketRepository.findById(ticketId)
                    .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));

            // UC03-E1: Gửi kênh lỗi -> KHÔNG đổi trạng thái & KHÔNG tính FIRST_RESPONSE SLA
            if (deliverySucceeded) {
                eventPublisher.publishEvent(
                        new TicketPublicReplySentEvent(currentTicket.getId(), outbound.getId(), senderType, deliveredAt)
                );
            }

            return new DeliveryCommitResult(outbound, currentTicket.getStatus(), currentTicket.getVersion());
        });

        if (!deliverySucceeded || !prepared.wantsStatusChange()) {
            return new StaffMessageCreateResponse(
                    toStaffMessageDto(committed.message()),
                    committed.ticketStatus(),
                    committed.ticketVersion()
            );
        }

        // TX3: chuyển trạng thái ticket với optimistic lock tách biệt khỏi kết quả delivery đã commit ở TX2
        return executeInRequiresNew(() -> {
            Ticket currentTicket = requireAssignedAgentTicket(principal, ticketId);
            if (request.targetStatus() != currentTicket.getStatus()) {
                if (request.version() == null || currentTicket.getVersion() != request.version()) {
                    Map<String, Object> extra = new LinkedHashMap<>();
                    extra.put("messageDelivered", true);
                    extra.put("deliveryStatus", finalDeliveryStatus.name());
                    if (committed.message().getId() != null) {
                        extra.put("messageId", committed.message().getId());
                    }
                    throw new OptimisticLockConflictException(
                            currentTicket.getVersion(),
                            "Tin nhắn đã được gửi thành công, nhưng không thể cập nhật trạng thái do ticket đã thay đổi. Vui lòng tải lại bản mới nhất.",
                            extra
                    );
                }
                stateMachineGuard.validateTransition(currentTicket.getStatus(), request.targetStatus(), request.resolutionCode(), null);
                applyStatusTransition(currentTicket, principal.userId(), request.targetStatus(), request.resolutionCode(), null, deliveredAt);
                currentTicket = ticketRepository.saveAndFlush(currentTicket);
            }

            return new StaffMessageCreateResponse(
                    toStaffMessageDto(committed.message()),
                    currentTicket.getStatus(),
                    currentTicket.getVersion()
            );
        });
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public StaffMessageDto retryFailedMessage(HelpdeskUserPrincipal principal, Long ticketId, Long messageId) {
        record RetryContext(Ticket ticket, TicketMessage message) {
        }

        RetryContext ctx = executeInRequiresNew(() -> {
            Ticket ticket = requireAssignedAgentTicket(principal, ticketId);
            if (ticket.getStatus().isTerminal()) {
                throw BusinessException.unprocessable(
                        ErrorCode.INVALID_STATE_TRANSITION,
                        "Không thể thử gửi lại tin nhắn trên ticket đã đóng hoặc đã hủy."
                );
            }
            TicketMessage message = ticketMessageRepository.findByIdAndTicketId(messageId, ticketId)
                    .orElseThrow(() -> BusinessException.notFound("TicketMessage", messageId));

            if (message.getVisibility() != MessageVisibility.PUBLIC
                    || message.getDirection() != MessageDirection.OUTBOUND
                    || message.getDeliveryStatus() != MessageDeliveryStatus.FAILED) {
                throw BusinessException.unprocessable(
                        ErrorCode.VALIDATION_ERROR,
                        "Chỉ hỗ trợ thử gửi lại các tin nhắn PUBLIC có trạng thái FAILED."
                );
            }
            message.setDeliveryStatus(MessageDeliveryStatus.PENDING);
            message = ticketMessageRepository.save(message);
            return new RetryContext(ticket, message);
        });

        // Gọi kênh ngoài NGOÀI transaction DB
        MessageDeliveryStatus deliveryStatus;
        try {
            deliveryStatus = outboundChannelAdapter.deliver(ctx.ticket(), ctx.message());
        } catch (RuntimeException ex) {
            markDeliveryFailed(ctx.message());
            throw ex;
        }
        MessageDeliveryStatus finalDeliveryStatus = deliveryStatus != null ? deliveryStatus : MessageDeliveryStatus.FAILED;
        Instant deliveredAt = Instant.now(clock);
        boolean deliverySucceeded = finalDeliveryStatus == MessageDeliveryStatus.SENT
                || finalDeliveryStatus == MessageDeliveryStatus.DELIVERED;

        return executeInRequiresNew(() -> {
            TicketMessage message = reloadOrFallback(ctx.message());
            message.setDeliveryStatus(finalDeliveryStatus);
            if (deliverySucceeded) {
                message.setOccurredAt(deliveredAt);
            }
            TicketMessage saved = ticketMessageRepository.save(message);

            if (deliverySucceeded) {
                boolean terminalNow = ticketRepository.findById(ticketId)
                        .map(t -> t.getStatus().isTerminal())
                        .orElse(false);
                if (!terminalNow) {
                    eventPublisher.publishEvent(new TicketPublicReplySentEvent(
                            ctx.ticket().getId(), saved.getId(), saved.getSenderType(), deliveredAt
                    ));
                }
            }
            return toStaffMessageDto(saved);
        });
    }

    @Transactional
    public StaffTicketDetailDto updateStatus(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            StatusUpdateRequest request
    ) {
        Ticket ticket = requireAssignedAgentTicket(principal, ticketId);
        verifyVersion(ticket, request.version());
        stateMachineGuard.validateTransition(ticket.getStatus(), request.targetStatus(), request.resolutionCode(), request.cancelReason());

        Instant now = Instant.now(clock);
        applyStatusTransition(ticket, principal.userId(), request.targetStatus(), request.resolutionCode(), request.cancelReason(), now);
        Ticket saved = ticketRepository.saveAndFlush(ticket);
        return toStaffDetailDto(saved);
    }

    @Transactional
    public StaffTicketDetailDto updateMetadata(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            MetadataUpdateRequest request
    ) {
        Ticket ticket = requireAccessibleStaffTicket(principal, ticketId);
        verifyVersion(ticket, request.version());
        Instant now = Instant.now(clock);

        if (request.priority() != null && request.priority() != ticket.getPriority()) {
            if (!principal.hasRole("SUPERVISOR")) {
                throw BusinessException.forbidden(ErrorCode.FORBIDDEN, "Chỉ Supervisor được thay đổi mức ưu tiên.");
            }
            String oldVal = ticket.getPriority().name();
            ticket.setPriority(request.priority());
            recordEvent(ticket.getId(), principal.userId(), TicketEventAction.PRIORITY_CHANGE, "priority", oldVal, request.priority().name(), null, now);
        }

        if (request.categoryId() != null && !request.categoryId().equals(ticket.getCategoryId())) {
            identityDirectoryService.requireCategoryById(request.categoryId());
            String oldVal = ticket.getCategoryId() != null ? ticket.getCategoryId().toString() : null;
            ticket.setCategoryId(request.categoryId());
            recordEvent(ticket.getId(), principal.userId(), TicketEventAction.CATEGORY_CHANGE, "category_id", oldVal, request.categoryId().toString(), null, now);
        }

        Ticket saved = ticketRepository.saveAndFlush(ticket);
        return toStaffDetailDto(saved);
    }

    @Transactional
    public StaffTicketDetailDto transferTicket(
            HelpdeskUserPrincipal principal,
            Long ticketId,
            TransferTicketRequest request
    ) {
        Ticket ticket = requireAccessibleStaffTicket(principal, ticketId);
        verifyVersion(ticket, request.version());
        if (!principal.hasRole("SUPERVISOR") ||
                !identityDirectoryService.findSupervisedTeamIds(principal.userId()).contains(request.teamId())) {
            throw BusinessException.forbidden(ErrorCode.TEAM_SCOPE_DENIED, "Nhóm đích ngoài phạm vi quản lý.");
        }

        if (request.assignedAgentId() != null
                && !identityDirectoryService.findAvailableActiveAgentIdsInTeam(request.teamId()).contains(request.assignedAgentId())) {
            throw BusinessException.unprocessable(
                    ErrorCode.AGENT_NOT_IN_TEAM,
                    "Nhân viên không thuộc nhóm đích hoặc không khả dụng."
            );
        }

        Instant now = Instant.now(clock);
        String oldAssignment = "team=" + ticket.getTeamId() + ",agent=" + ticket.getAssignedAgentId();
        ticket.setTeamId(request.teamId());
        ticket.setAssignedAgentId(request.assignedAgentId());
        if (ticket.getStatus() == TicketStatus.NEW && request.assignedAgentId() != null) {
            ticket.setStatus(TicketStatus.ASSIGNED);
        }

        Ticket saved = ticketRepository.saveAndFlush(ticket);
        String newAssignment = "team=" + saved.getTeamId() + ",agent=" + saved.getAssignedAgentId();
        recordEvent(saved.getId(), principal.userId(), TicketEventAction.ASSIGNMENT_CHANGE, "assignment", oldAssignment, newAssignment, request.reason().trim(), now);
        return toStaffDetailDto(saved);
    }

    @Transactional(readOnly = true)
    public List<TicketEventDto> listTicketEvents(HelpdeskUserPrincipal principal, Long ticketId) {
        requireAccessibleStaffTicket(principal, ticketId);
        return ticketEventRepository.findByTicketIdOrderByCreatedAtAscIdAsc(ticketId).stream()
                .map(e -> new TicketEventDto(
                        e.getId(), e.getTicketId(), e.getActorId(), e.getActionType(),
                        e.getFieldName(), e.getOldValue(), e.getNewValue(), e.getReason(), e.getCreatedAt()
                ))
                .toList();
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private void applyStatusTransition(
            Ticket ticket,
            Long actorId,
            TicketStatus targetStatus,
            String resolutionCode,
            String cancelReason,
            Instant now
    ) {
        TicketStatus oldStatus = ticket.getStatus();
        if (oldStatus == targetStatus) {
            return;
        }
        ticket.setStatus(targetStatus);
        if (targetStatus == TicketStatus.RESOLVED) {
            ticket.setResolutionCode(resolutionCode.trim());
            ticket.setResolvedAt(now);
            satisfactionRatingRepository.findByTicketId(ticket.getId())
                    .orElseGet(() -> satisfactionRatingRepository.save(new SatisfactionRating(ticket.getId(), ticket.getCustomerId(), now)));
        } else if (targetStatus == TicketStatus.CLOSED) {
            ticket.setClosedAt(now);
        } else if (targetStatus == TicketStatus.CANCELLED) {
            ticket.setCancelReason(cancelReason.trim());
        }

        TicketEventAction action = targetStatus == TicketStatus.CANCELLED
                ? TicketEventAction.CANCELLED
                : TicketEventAction.STATUS_CHANGE;
        String reason = targetStatus == TicketStatus.CANCELLED ? cancelReason.trim() : resolutionCode;
        recordEvent(ticket.getId(), actorId, action, "status", oldStatus.name(), targetStatus.name(), reason, now);
        eventPublisher.publishEvent(new TicketStatusChangedEvent(ticket.getId(), oldStatus, targetStatus, now));
    }

    private void verifyVersion(Ticket ticket, Integer expectedVersion) {
        if (expectedVersion == null || ticket.getVersion() != expectedVersion) {
            throw new OptimisticLockConflictException(ticket.getVersion());
        }
    }

    private Long requireCustomerId(HelpdeskUserPrincipal principal) {
        if (principal.customerId() == null) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Tài khoản chưa liên kết hồ sơ khách hàng.");
        }
        return principal.customerId();
    }

    private Ticket requireOwnedCustomerTicket(HelpdeskUserPrincipal principal, Long ticketId) {
        Long customerId = requireCustomerId(principal);
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));
        if (!customerId.equals(ticket.getCustomerId())) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Bạn không có quyền truy cập ticket này.");
        }
        return ticket;
    }

    private Ticket requireAssignedAgentTicket(HelpdeskUserPrincipal principal, Long ticketId) {
        Ticket ticket = requireAccessibleStaffTicket(principal, ticketId);
        if (!principal.roles().equals(Set.of("AGENT")) || !principal.userId().equals(ticket.getAssignedAgentId())) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Chỉ nhân viên được phân công mới được xử lý ticket.");
        }
        return ticket;
    }

    private Ticket requireAccessibleStaffTicket(HelpdeskUserPrincipal principal, Long ticketId) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> BusinessException.notFound("Ticket", ticketId));
        if (!principal.canReadTicket(ticket.getTeamId(), ticket.getAssignedAgentId())) {
            throw BusinessException.forbidden(ErrorCode.TICKET_ACCESS_DENIED, "Ticket nằm ngoài phạm vi nhóm bạn được phân quyền.");
        }
        return ticket;
    }

    private void recordEvent(
            Long ticketId, Long actorId, TicketEventAction action, String fieldName,
            String oldValue, String newValue, String reason, Instant createdAt
    ) {
        ticketEventRepository.save(new TicketEvent(ticketId, actorId, action, fieldName, oldValue, newValue, reason, createdAt));
    }

    private String generateTicketCode(Instant now) {
        int year = now.atZone(ZoneOffset.UTC).getYear();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return "HD-" + year + "-" + suffix;
    }

    private TicketMessage reloadOrFallback(TicketMessage detached) {
        if (detached.getId() != null) {
            return ticketMessageRepository.findById(detached.getId()).orElse(detached);
        }
        return detached;
    }

    private void markDeliveryFailed(TicketMessage detached) {
        executeInRequiresNew(() -> {
            TicketMessage message = reloadOrFallback(detached);
            message.setDeliveryStatus(MessageDeliveryStatus.FAILED);
            ticketMessageRepository.save(message);
            return null;
        });
    }

    private <T> T executeInRequiresNew(Supplier<T> action) {
        PlatformTransactionManager txManager = transactionManagerProvider != null
                ? transactionManagerProvider.getIfAvailable()
                : null;
        if (txManager == null) {
            return action.get();
        }
        TransactionTemplate template = new TransactionTemplate(txManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template.execute(status -> action.get());
    }

    private Map<Long, String> loadUserNames(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        return identityDirectoryService.findUsersByIds(userIds).values().stream()
                .collect(Collectors.toMap(AppUser::getId, AppUser::getFullName, (a, b) -> a));
    }

    private Map<Long, List<AttachmentSummaryDto>> loadAttachmentsByMessageIds(Collection<Long> messageIds) {
        AttachmentRepository attachmentRepository = attachmentRepositoryProvider != null
                ? attachmentRepositoryProvider.getIfAvailable()
                : null;
        if (attachmentRepository == null || messageIds == null || messageIds.isEmpty()) {
            return Map.of();
        }
        List<Long> nonNullIds = messageIds.stream().filter(Objects::nonNull).toList();
        if (nonNullIds.isEmpty()) {
            return Map.of();
        }
        return attachmentRepository.findByMessageIdInOrderByCreatedAtAsc(nonNullIds).stream()
                .collect(Collectors.groupingBy(
                        Attachment::getMessageId,
                        Collectors.mapping(
                                a -> new AttachmentSummaryDto(a.getId(), a.getFileName(), a.getMimeType(), a.getSizeBytes()),
                                Collectors.toList()
                        )
                ));
    }

    private CustomerTicketDetailDto toCustomerDetailDto(Ticket t) {
        String agentName = identityDirectoryService.findUserById(t.getAssignedAgentId())
                .map(AppUser::getFullName)
                .orElse(null);
        Optional<SatisfactionRating> ratingOpt = satisfactionRatingRepository.findByTicketId(t.getId());
        return toCustomerDetailDto(t, agentName, ratingOpt);
    }

    private CustomerTicketDetailDto toCustomerDetailDto(
            Ticket t,
            String agentName,
            Optional<SatisfactionRating> ratingOpt
    ) {
        boolean eligible = t.getStatus() == TicketStatus.RESOLVED || t.getStatus() == TicketStatus.CLOSED;
        CsatSummaryDto csat = ratingOpt
                .map(r -> new CsatSummaryDto(eligible, r.getSubmittedAt() != null,
                        r.getScore() != null ? r.getScore().intValue() : null, r.getComment(), r.getSubmittedAt()))
                .orElse(new CsatSummaryDto(eligible, false, null, null, null));

        return new CustomerTicketDetailDto(
                t.getId(), t.getTicketCode(), t.getSubject(), t.getDescription(), t.getStatus(),
                t.getChannelId(), t.getCategoryId(), agentName, t.getResolutionCode(),
                t.getResolvedAt(), t.getClosedAt(), t.getCreatedAt(), t.getUpdatedAt(), t.getVersion(), csat
        );
    }

    private CustomerMessageDto toCustomerMessageDto(TicketMessage m) {
        String senderName = identityDirectoryService.findUserById(m.getSenderUserId())
                .map(AppUser::getFullName)
                .orElse(m.getSenderType().name());
        List<AttachmentSummaryDto> attachments = m.getId() != null
                ? loadAttachmentsByMessageIds(List.of(m.getId())).getOrDefault(m.getId(), List.of())
                : List.of();
        return new CustomerMessageDto(
                m.getId(), m.getSenderType(), senderName, m.getDirection(),
                m.isAutoAck(), m.getBody(), m.getOccurredAt(), List.of(), attachments
        );
    }

    private CustomerMessageDto toCustomerMessageDto(
            TicketMessage m,
            Map<Long, String> senderNames,
            Map<Long, List<AttachmentSummaryDto>> attachmentsByMessageId
    ) {
        String senderName = m.getSenderUserId() != null
                ? senderNames.getOrDefault(m.getSenderUserId(), m.getSenderType().name())
                : m.getSenderType().name();
        List<AttachmentSummaryDto> attachments = m.getId() != null
                ? attachmentsByMessageId.getOrDefault(m.getId(), List.of())
                : List.of();
        return new CustomerMessageDto(
                m.getId(), m.getSenderType(), senderName, m.getDirection(),
                m.isAutoAck(), m.getBody(), m.getOccurredAt(), List.of(), attachments
        );
    }

    private StaffTicketDetailDto toStaffDetailDto(Ticket t) {
        return new StaffTicketDetailDto(
                t.getId(), t.getTicketCode(), t.getConversationId(), t.getParentTicketId(),
                t.getSubject(), t.getDescription(), t.getStatus(), t.getPriority(),
                t.getResolutionCode(), t.getCancelReason(), t.getChannelId(), t.getCategoryId(),
                t.getTeamId(), t.getAssignedAgentId(), t.getCustomerId(),
                stateMachineGuard.allowedTransitionNames(t.getStatus()),
                t.getResolvedAt(), t.getClosedAt(), t.getCreatedAt(), t.getUpdatedAt(), t.getVersion()
        );
    }

    private StaffMessageDto toStaffMessageDto(TicketMessage m) {
        String senderName = identityDirectoryService.findUserById(m.getSenderUserId())
                .map(AppUser::getFullName)
                .orElse(m.getSenderType().name());
        List<AttachmentSummaryDto> attachments = m.getId() != null
                ? loadAttachmentsByMessageIds(List.of(m.getId())).getOrDefault(m.getId(), List.of())
                : List.of();
        return new StaffMessageDto(
                m.getId(), m.getTicketId(), m.getSenderUserId(), senderName, m.getSenderType(),
                m.getDirection(), m.getVisibility(), m.isAutoAck(), m.getBody(),
                m.getDeliveryStatus(), m.getOccurredAt(), attachments
        );
    }

    private StaffMessageDto toStaffMessageDto(
            TicketMessage m,
            Map<Long, String> senderNames,
            Map<Long, List<AttachmentSummaryDto>> attachmentsByMessageId
    ) {
        String senderName = m.getSenderUserId() != null
                ? senderNames.getOrDefault(m.getSenderUserId(), m.getSenderType().name())
                : m.getSenderType().name();
        List<AttachmentSummaryDto> attachments = m.getId() != null
                ? attachmentsByMessageId.getOrDefault(m.getId(), List.of())
                : List.of();
        return new StaffMessageDto(
                m.getId(), m.getTicketId(), m.getSenderUserId(), senderName, m.getSenderType(),
                m.getDirection(), m.getVisibility(), m.isAutoAck(), m.getBody(),
                m.getDeliveryStatus(), m.getOccurredAt(), attachments
        );
    }
}
