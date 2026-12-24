package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.identity.entity.Channel;
import com.helpdesk.modules.identity.entity.ChannelAccount;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.adapter.SocialChatInboundAdapter;
import com.helpdesk.modules.intake.entity.InboundEvent;
import com.helpdesk.modules.intake.repository.*;
import com.helpdesk.modules.ticket.service.TicketIntakePort;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookSender;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundRequest;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class SocialWebhookServiceTest {
    private final SocialIntegrationSettings settings = new SocialIntegrationSettings(
            "123", "page-token", "app-secret", "verify-token", "v27.0", "999:bot-token", "tg-secret",
            "https://example.test");
    private final IntakeService intake = mock(IntakeService.class);
    private final SocialWebhookService service = new SocialWebhookService(settings, new ObjectMapper(), intake);

    @Test
    void facebookChallengeRequiresValidToken() {
        assertThat(service.verifyFacebook("subscribe", "verify-token", "12345")).isEqualTo("12345");
        assertThatThrownBy(() -> service.verifyFacebook("subscribe", "wrong", "12345"))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void facebookRejectsTamperedBodyAndNormalizesOnlyIncomingText() throws Exception {
        byte[] body = bytes("""
                {"object":"page","entry":[
                  {"id":"123","messaging":[
                    {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_1","text":"Xin chào"}},
                    {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_2","text":"Cần hỗ trợ"}},
                    {"sender":{"id":"123"},"recipient":{"id":"456"},"message":{"mid":"echo","text":"Reply","is_echo":true}},
                    {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"image","attachments":[]}}
                  ]},
                  {"id":"999","messaging":[{"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"wrong","text":"Wrong page"}}]}
                ]}
                """);
        assertThatThrownBy(() -> service.receiveFacebook(body, "sha256=" + "0".repeat(64)))
                .isInstanceOf(BusinessException.class);
        verifyNoInteractions(intake);
        String signature = sign(body);
        service.receiveFacebook(body, signature);
        service.receiveFacebook(body, signature);
        ArgumentCaptor<WebhookInboundRequest> requests = ArgumentCaptor.forClass(WebhookInboundRequest.class);
        verify(intake, times(4)).processNativeWebhook(eq(ChannelCode.FACEBOOK), requests.capture());
        var results = requests.getAllValues();
        assertThat(results.get(0).channelAccountCode()).isEqualTo(SocialIntegrationSettings.FACEBOOK_ACCOUNT);
        assertThat(results.get(0).externalThreadId()).isEqualTo("fb:123:456");
        assertThat(results.get(0).body()).isEqualTo("Xin chào");
        assertThat(results.get(0).externalEventId()).isEqualTo(results.get(2).externalEventId());
        assertThat(results.get(0).externalEventId()).isNotEqualTo(results.get(1).externalEventId());
    }

    @Test
    void telegramRequiresSecretAndPrivateUserChat() {
        byte[] body = bytes("""
                {"update_id":44,"message":{"message_id":55,"date":1760000000,
                  "from":{"id":777,"is_bot":false,"first_name":"Lan"},
                  "chat":{"id":777,"type":"private"},"text":"Bảo hành"}}
                """);
        assertThatThrownBy(() -> service.receiveTelegram(body, "incorrect"))
                .isInstanceOf(BusinessException.class);
        verifyNoInteractions(intake);
        service.receiveTelegram(bytes(new String(body, StandardCharsets.UTF_8).replace("private", "group")), "tg-secret");
        service.receiveTelegram(bytes(new String(body, StandardCharsets.UTF_8).replace("false", "true")), "tg-secret");
        verifyNoInteractions(intake);
        service.receiveTelegram(body, "tg-secret");
        ArgumentCaptor<WebhookInboundRequest> request = ArgumentCaptor.forClass(WebhookInboundRequest.class);
        verify(intake).processNativeWebhook(eq(ChannelCode.TELEGRAM), request.capture());
        assertThat(request.getValue().externalThreadId()).isEqualTo("tg:999:777");
        assertThat(request.getValue().externalEventId()).isEqualTo("tg:999:44");
        assertThat(request.getValue().body()).isEqualTo("Bảo hành");
    }

    @Test
    void duplicateNativeEventUsesSameTicketAndGenericWebhookCannotSpoofNativeAccount() {
        var events = mock(InboundEventRepository.class);
        var identity = mock(IdentityDirectoryService.class);
        var tickets = mock(TicketIntakePort.class);
        var customers = mock(CustomerRepository.class);
        var clock = Clock.fixed(Instant.parse("2026-12-01T10:00:00Z"), ZoneOffset.UTC);
        IntakeService realIntake = new IntakeService(events, mock(OutboxEventRepository.class), customers,
                mock(CustomerIdentityRepository.class), mock(ConversationRepository.class), identity, tickets,
                List.of(new SocialChatInboundAdapter()), new ObjectMapper(), clock, "legacy-secret");
        Channel channel = BeanUtils.instantiateClass(Channel.class);
        ReflectionTestUtils.setField(channel, "code", ChannelCode.TELEGRAM);
        ReflectionTestUtils.setField(channel, "id", 6L);
        ChannelAccount account = new ChannelAccount(channel, SocialIntegrationSettings.TELEGRAM_ACCOUNT, "Telegram", null);
        ReflectionTestUtils.setField(account, "id", 7L);
        when(identity.lockActiveChannelAccount(SocialIntegrationSettings.TELEGRAM_ACCOUNT)).thenReturn(account);
        InboundEvent event = new InboundEvent(7L, "tg:999:44", null, "hash", "{}", clock.instant());
        event.markProcessed(101L, 201L, clock.instant());
        when(events.findByChannelAccountIdAndExternalEventId(7L, "tg:999:44")).thenReturn(Optional.of(event));
        var request = new WebhookInboundRequest(SocialIntegrationSettings.TELEGRAM_ACCOUNT,
                "tg:999:44", "tg:999:777", "tg:999:777:55",
                new WebhookSender("tg:999:777", "Lan", null, null), null, "Xin chào", clock.instant());
        var duplicate = realIntake.processNativeWebhook(ChannelCode.TELEGRAM, request);
        assertThat(duplicate.duplicate()).isTrue();
        assertThat(duplicate.ticketId()).isEqualTo(101L);
        verifyNoInteractions(customers, tickets);
        assertThatThrownBy(() -> realIntake.processWebhook(ChannelCode.FACEBOOK, null, null,
                "{\"channelAccountCode\":\"FB_MESSENGER_NATIVE\"}")).isInstanceOf(BusinessException.class);
    }

    private static byte[] bytes(String value) { return value.getBytes(StandardCharsets.UTF_8); }

    private static String sign(byte[] body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(bytes("app-secret"), "HmacSHA256"));
        return "sha256=" + HexFormat.of().formatHex(mac.doFinal(body));
    }
}
