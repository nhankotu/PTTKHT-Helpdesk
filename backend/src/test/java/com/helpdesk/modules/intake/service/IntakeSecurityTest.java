package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.common.security.JwtProperties;
import com.helpdesk.common.security.JwtTokenProvider;
import com.helpdesk.modules.identity.entity.Channel;
import com.helpdesk.modules.identity.entity.ChannelAccount;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.adapter.EmailInboundAdapter;
import com.helpdesk.modules.intake.adapter.SocialChatInboundAdapter;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeResponse;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundResponse;
import com.helpdesk.modules.intake.entity.InboundEvent;
import com.helpdesk.modules.intake.entity.InboundProcessStatus;
import com.helpdesk.modules.intake.repository.ConversationRepository;
import com.helpdesk.modules.intake.repository.CustomerIdentityRepository;
import com.helpdesk.modules.intake.repository.CustomerRepository;
import com.helpdesk.modules.intake.repository.InboundEventRepository;
import com.helpdesk.modules.intake.repository.OutboxEventRepository;
import com.helpdesk.modules.ticket.service.TicketIntakePort;
import com.helpdesk.modules.ticket.service.TicketIntakePort.TicketAccessInfo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IntakeSecurityTest {

    @Mock private InboundEventRepository inboundEventRepository;
    @Mock private OutboxEventRepository outboxEventRepository;
    @Mock private CustomerRepository customerRepository;
    @Mock private CustomerIdentityRepository customerIdentityRepository;
    @Mock private ConversationRepository conversationRepository;
    @Mock private IdentityDirectoryService identityDirectoryService;
    @Mock private TicketIntakePort ticketIntakePort;

    private IntakeService intakeService;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();
    private final Instant fixedNow = Instant.parse("2026-11-22T03:00:00Z");

    @BeforeEach
    void setUp() {
        intakeService = new IntakeService(
                inboundEventRepository,
                outboxEventRepository,
                customerRepository,
                customerIdentityRepository,
                conversationRepository,
                identityDirectoryService,
                ticketIntakePort,
                List.of(new EmailInboundAdapter(), new SocialChatInboundAdapter()),
                objectMapper,
                Clock.fixed(fixedNow, ZoneOffset.UTC),
                "top-secret-webhook-key"
        );
    }

    @Test
    @DisplayName("ISS-01: Customer khác và Agent ngoài nhóm bị chặn 403 trên getWebRequestStatus, chủ sở hữu và Admin được phép")
    void webRequestStatusEnforcesTicketScope() {
        InboundEvent event = new InboundEvent(1L, "WEB:key-99", "key-99", "hash", "{}", fixedNow);
        event.markProcessed(500L, 600L, fixedNow);
        ReflectionTestUtils.setField(event, "id", 88L);

        when(inboundEventRepository.findById(88L)).thenReturn(Optional.of(event));
        when(ticketIntakePort.findTicketAccessInfo(500L))
                .thenReturn(Optional.of(new TicketAccessInfo(500L, 100L, 2L, 12L)));

        HelpdeskUserPrincipal otherCustomer = new HelpdeskUserPrincipal(2L, "other@ex.com", Set.of("CUSTOMER"), Set.of(), 999L);
        assertThatThrownBy(() -> intakeService.getWebRequestStatus(otherCustomer, 88L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);

        HelpdeskUserPrincipal outsideAgent = new HelpdeskUserPrincipal(20L, "agent2@ex.com", Set.of("AGENT"), Set.of(5L), null);
        assertThatThrownBy(() -> intakeService.getWebRequestStatus(outsideAgent, 88L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.TICKET_ACCESS_DENIED);

        HelpdeskUserPrincipal owner = new HelpdeskUserPrincipal(1L, "owner@ex.com", Set.of("CUSTOMER"), Set.of(), 100L);
        WebIntakeResponse ownerRes = intakeService.getWebRequestStatus(owner, 88L);
        assertThat(ownerRes.ticketId()).isEqualTo(500L);

        HelpdeskUserPrincipal admin = new HelpdeskUserPrincipal(99L, "admin@ex.com", Set.of("SUPERVISOR"), Set.of(), null);
        WebIntakeResponse adminRes = intakeService.getWebRequestStatus(admin, 88L);
        assertThat(adminRes.ticketId()).isEqualTo(500L);
    }

    @Test
    @DisplayName("ISS-02: Webhook HMAC hợp lệ được xử lý, sai chữ ký / payload bị sửa / timestamp quá 300s trả 401")
    void webhookHmacVerificationAndReplayProtection() {
        String rawBody = """
                {
                  "channelAccountCode": "EMAIL_SUPPORT",
                  "externalEventId": "evt-hmac-1",
                  "externalThreadId": "thr-hmac-1",
                  "sender": { "externalUserId": "u1", "displayName": "Khách A", "email": "a@ex.com" },
                  "subject": "Test HMAC",
                  "body": "Nội dung"
                }
                """;
        String freshTs = String.valueOf(fixedNow.getEpochSecond());
        String validSig = "sha256=" + WebhookSignatureVerifier.sign("top-secret-webhook-key", freshTs, rawBody);

        Channel emailChannel = BeanUtils.instantiateClass(Channel.class);
        ReflectionTestUtils.setField(emailChannel, "code", ChannelCode.EMAIL);
        ReflectionTestUtils.setField(emailChannel, "name", "Email");
        ChannelAccount account = new ChannelAccount(emailChannel, "EMAIL_SUPPORT", "Support Email", null);
        ReflectionTestUtils.setField(account, "id", 1L);

        InboundEvent duplicateEvent = new InboundEvent(1L, "evt-hmac-1", null, "h", "{}", fixedNow);
        duplicateEvent.markProcessed(77L, 88L, fixedNow);
        ReflectionTestUtils.setField(duplicateEvent, "id", 901L);

        when(identityDirectoryService.findActiveChannelAccount("EMAIL_SUPPORT")).thenReturn(Optional.of(account));
        when(identityDirectoryService.requireActiveChannelAccount("EMAIL_SUPPORT")).thenReturn(account);
        when(inboundEventRepository.findByChannelAccountIdAndExternalEventId(1L, "evt-hmac-1"))
                .thenReturn(Optional.of(duplicateEvent));

        WebhookInboundResponse ok = intakeService.processWebhook(ChannelCode.EMAIL, validSig, freshTs, rawBody);
        assertThat(ok.processStatus()).isEqualTo(InboundProcessStatus.PROCESSED);
        assertThat(ok.duplicate()).isTrue();

        String tamperedBody = rawBody.replace("Nội dung", "Nội dung giả");
        assertThatThrownBy(() -> intakeService.processWebhook(ChannelCode.EMAIL, validSig, freshTs, tamperedBody))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_WEBHOOK_SIGNATURE);

        String staleTs = String.valueOf(fixedNow.minusSeconds(301).getEpochSecond());
        String staleSig = "sha256=" + WebhookSignatureVerifier.sign("top-secret-webhook-key", staleTs, rawBody);
        assertThatThrownBy(() -> intakeService.processWebhook(ChannelCode.EMAIL, staleSig, staleTs, rawBody))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_WEBHOOK_SIGNATURE);
    }

    @Test
    @DisplayName("ISS-02: JwtTokenProvider fail-fast khi JWT_SECRET rỗng hoặc ngắn hơn 32 bytes")
    void jwtTokenProviderFailsFastOnWeakOrMissingSecret() {
        Clock clock = Clock.fixed(fixedNow, ZoneOffset.UTC);
        assertThatThrownBy(() -> new JwtTokenProvider(new JwtProperties("", 3600, 86400), clock))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtTokenProvider(new JwtProperties("too-short-secret", 3600, 86400), clock))
                .isInstanceOf(IllegalStateException.class);
    }
}
