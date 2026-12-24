package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.common.integration.SocialProviderClient;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.identity.entity.Channel;
import com.helpdesk.modules.identity.entity.ChannelAccount;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.adapter.SocialChatInboundAdapter;
import com.helpdesk.modules.intake.entity.InboundEvent;
import com.helpdesk.modules.intake.entity.InboundProcessStatus;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundResponse;
import com.helpdesk.modules.intake.repository.*;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts;
import com.helpdesk.modules.knowledge.rag.pipeline.RagPipeline;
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

    @Test
    void telegramRequiresInlineTopicSelectionBeforeCreatingTicket() {
        var provider = mock(SocialProviderClient.class);
        var rag = mock(RagPipeline.class);
        var smartService = new SocialWebhookService(settings, new ObjectMapper(), intake, provider, rag);
        when(intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, "tg:999:777")).thenReturn(false);

        // Menu must expose the 4 business categories and omit the shortcut "Gặp nhân viên" (OTHER) button.
        var menuPayloads = SocialWebhookService.TELEGRAM_INLINE_MENU.stream()
                .flatMap(List::stream)
                .map(SocialProviderClient.InlineButton::callbackData)
                .toList();
        assertThat(menuPayloads).containsExactly("topic:ORDER", "topic:TECHNICAL", "topic:PAYMENT", "topic:ACCOUNT");

        // /start, gibberish "abc", and greeting must NEVER create a ticket.
        smartService.receiveTelegram(telegramPayload(10, 11, 777, "/start"), "tg-secret");
        smartService.receiveTelegram(telegramPayload(11, 12, 777, "abc"), "tg-secret");
        smartService.receiveTelegram(telegramPayload(12, 13, 777, "alo"), "tg-secret");

        verify(intake, never()).processNativeWebhook(eq(ChannelCode.TELEGRAM), any());
        verify(provider, times(1)).clearTelegramReplyKeyboard(eq("777"), anyString());
        verify(provider, times(3)).sendTelegramInlineKeyboard(eq("777"), anyString(), eq(SocialWebhookService.TELEGRAM_INLINE_MENU));
        verifyNoInteractions(rag);

        // /start still shows inline menu even when an open ticket exists.
        when(intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, "tg:999:777")).thenReturn(true);
        smartService.receiveTelegram(telegramPayload(13, 14, 777, "/start"), "tg-secret");
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.TELEGRAM), any());
        verify(provider, times(2)).clearTelegramReplyKeyboard(eq("777"), anyString());
        verify(provider, times(4)).sendTelegramInlineKeyboard(eq("777"), anyString(), eq(SocialWebhookService.TELEGRAM_INLINE_MENU));
    }

    @Test
    void telegramDeflectsPolicyQuestionAndCreatesTicketAfterTopicCallbackWithCancelSupport() {
        var provider = mock(SocialProviderClient.class);
        var rag = mock(RagPipeline.class);
        var smartService = new SocialWebhookService(settings, new ObjectMapper(), intake, provider, rag);
        when(intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, "tg:999:777")).thenReturn(false);

        var evidence = new RagContracts.Evidence(1L, 1L, "CPS-DOI-TRA", "hash-v1", 0, "Đổi trả",
                "Đổi trả trong 30 ngày nếu lỗi nhà sản xuất", new java.math.BigDecimal("0.92"));
        var draft = new RagContracts.Draft(RagContracts.Decision.ANSWER, "Bạn được đổi trả trong 30 ngày.",
                List.of(evidence), new java.math.BigDecimal("0.95"), null);
        var execution = new RagContracts.Execution("req-1", draft, null, "mock", 10);
        when(rag.customerAnswer(eq("Chính sách đổi trả thế nào?"), anyList())).thenReturn(execution);

        // Policy question answered by RAG without creating ticket.
        smartService.receiveTelegram(telegramPayload(20, 21, 777, "Chính sách đổi trả thế nào?"), "tg-secret");
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.TELEGRAM), any());
        verify(provider).sendTelegramInlineKeyboard(eq("777"), contains("CPS-DOI-TRA"), eq(SocialWebhookService.TELEGRAM_INLINE_MENU));

        // Selecting a topic then cancelling must not create a ticket on subsequent "abc".
        smartService.receiveTelegram(telegramCallback(21, "cb-1", 777, "topic:PAYMENT"), "tg-secret");
        verify(provider).answerTelegramCallback("cb-1", null);
        verify(provider).sendTelegramInlineKeyboard(eq("777"), contains("Thanh toán"), eq(SocialWebhookService.TELEGRAM_CANCEL_MENU));

        smartService.receiveTelegram(telegramCallback(22, "cb-2", 777, "topic:CANCEL"), "tg-secret");
        verify(provider).answerTelegramCallback("cb-2", null);
        smartService.receiveTelegram(telegramPayload(23, 24, 777, "abc"), "tg-secret");
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.TELEGRAM), any());

        // Selecting ORDER topic then sending problem creates ticket with categoryCode hint + sends auto-ack.
        smartService.receiveTelegram(telegramCallback(24, "cb-3", 777, "topic:ORDER"), "tg-secret");
        when(intake.processNativeWebhook(eq(ChannelCode.TELEGRAM), any(), eq("ORDER")))
                .thenReturn(new WebhookInboundResponse(1L, "tg:999:25", InboundProcessStatus.PROCESSED, false,
                        "TICKET_CREATED", 55L, "HD-2026-0055", 99L));
        smartService.receiveTelegram(telegramPayload(25, 26, 777, "ORD-2026-88 bị lỗi màn hình"), "tg-secret");
        ArgumentCaptor<WebhookInboundRequest> captor = ArgumentCaptor.forClass(WebhookInboundRequest.class);
        verify(intake).processNativeWebhook(eq(ChannelCode.TELEGRAM), captor.capture(), eq("ORDER"));
        assertThat(captor.getValue().subject()).startsWith("[Đơn hàng & Giao nhận]");
        assertThat(captor.getValue().body()).isEqualTo("ORD-2026-88 bị lỗi màn hình");
        verify(provider).sendTelegram(eq("777"), contains("HD-2026-0055"));

        // Follow-up message on open ticket appends directly without needing menu or duplicate auto-ack.
        when(intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, "tg:999:777")).thenReturn(true);
        when(intake.processNativeWebhook(eq(ChannelCode.TELEGRAM), any()))
                .thenReturn(new WebhookInboundResponse(2L, "tg:999:26", InboundProcessStatus.PROCESSED, false,
                        "MESSAGE_APPENDED", 55L, "HD-2026-0055", 100L));
        smartService.receiveTelegram(telegramPayload(26, 27, 777, "Em gửi thêm thông tin ạ"), "tg-secret");
        verify(intake).processNativeWebhook(eq(ChannelCode.TELEGRAM), any());
        verify(provider, times(1)).sendTelegram(eq("777"), anyString());
    }

    @Test
    void facebookSupportsQuickRepliesRagDeflectionAndHotroFallback() throws Exception {
        var provider = mock(SocialProviderClient.class);
        var rag = mock(RagPipeline.class);
        var smartService = new SocialWebhookService(settings, new ObjectMapper(), intake, provider, rag);
        when(intake.hasOpenNativeTicket(ChannelCode.FACEBOOK, "fb:123:456")).thenReturn(false);

        // Quick replies must match the 4 business categories and respect Meta's 20-char title limit.
        assertThat(SocialWebhookService.FACEBOOK_QUICK_REPLIES)
                .extracting(SocialProviderClient.QuickReplyButton::payload)
                .containsExactly("topic:ORDER", "topic:TECHNICAL", "topic:PAYMENT", "topic:ACCOUNT");
        assertThat(SocialWebhookService.FACEBOOK_QUICK_REPLIES)
                .allSatisfy(btn -> assertThat(btn.title().length()).isLessThanOrEqualTo(20));

        // 1. Untriggered gibberish sends Quick Replies guide without creating a ticket.
        byte[] gibberish = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_g","text":"abc"}}
                ]}]}
                """);
        smartService.receiveFacebook(gibberish, sign(gibberish));
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.FACEBOOK), any());
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.FACEBOOK), any(), anyString());
        verify(provider).sendFacebookQuickReplies(eq("456"), contains("HOTRO"), eq(SocialWebhookService.FACEBOOK_QUICK_REPLIES));

        // 2. Policy question answered by RAG + Quick Replies without creating a ticket.
        var evidence = new RagContracts.Evidence(1L, 1L, "CPS-DOI-TRA", "hash-v1", 0, "Đổi trả",
                "Đổi trả trong 30 ngày nếu lỗi nhà sản xuất", new java.math.BigDecimal("0.92"));
        var draft = new RagContracts.Draft(RagContracts.Decision.ANSWER, "Bạn được đổi trả trong 30 ngày.",
                List.of(evidence), new java.math.BigDecimal("0.95"), null);
        when(rag.customerAnswer(eq("Chính sách đổi trả thế nào?"), anyList()))
                .thenReturn(new RagContracts.Execution("req-fb", draft, null, "mock", 10));
        byte[] policyQuestion = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_p","text":"Chính sách đổi trả thế nào?"}}
                ]}]}
                """);
        smartService.receiveFacebook(policyQuestion, sign(policyQuestion));
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.FACEBOOK), any());
        verify(provider).sendFacebookQuickReplies(eq("456"), contains("CPS-DOI-TRA"), eq(SocialWebhookService.FACEBOOK_QUICK_REPLIES));

        // 3. Selecting ACCOUNT quick reply then cancelling must not create a ticket.
        byte[] pickAccount = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_qr1","text":"👤 Tài khoản","quick_reply":{"payload":"topic:ACCOUNT"}}}
                ]}]}
                """);
        smartService.receiveFacebook(pickAccount, sign(pickAccount));
        verify(provider).sendFacebookQuickReplies(eq("456"), contains("Tài khoản & Đăng nhập"), eq(SocialWebhookService.FACEBOOK_CANCEL_QUICK_REPLIES));

        byte[] cancelQr = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_qr2","text":"✕ Hủy","quick_reply":{"payload":"topic:CANCEL"}}}
                ]}]}
                """);
        smartService.receiveFacebook(cancelQr, sign(cancelQr));
        smartService.receiveFacebook(gibberish, sign(gibberish));
        verify(intake, never()).processNativeWebhook(eq(ChannelCode.FACEBOOK), any(), anyString());

        // 4. Selecting TECHNICAL quick reply then describing issue creates ticket with TECHNICAL hint.
        byte[] pickTech = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_qr3","text":"🔧 Kỹ thuật","quick_reply":{"payload":"topic:TECHNICAL"}}}
                ]}]}
                """);
        smartService.receiveFacebook(pickTech, sign(pickTech));
        when(intake.processNativeWebhook(eq(ChannelCode.FACEBOOK), any(), eq("TECHNICAL")))
                .thenReturn(new WebhookInboundResponse(30L, "fb-ev-tech", InboundProcessStatus.PROCESSED, false,
                        "TICKET_CREATED", 87L, "HD-2026-0087", 109L));
        byte[] techBody = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_t_desc","text":"Màn hình bị sọc xanh"}}
                ]}]}
                """);
        smartService.receiveFacebook(techBody, sign(techBody));
        ArgumentCaptor<WebhookInboundRequest> techCaptor = ArgumentCaptor.forClass(WebhookInboundRequest.class);
        verify(intake).processNativeWebhook(eq(ChannelCode.FACEBOOK), techCaptor.capture(), eq("TECHNICAL"));
        assertThat(techCaptor.getValue().subject()).startsWith("[Bảo hành & Kỹ thuật]");
        assertThat(techCaptor.getValue().body()).isEqualTo("Màn hình bị sọc xanh");
        verify(provider).sendFacebook(eq("456"), contains("HD-2026-0087"));

        // 5. Backwards-compatible HOTRO syntax routes via 2-arg call (AI classifier path).
        byte[] triggered = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_t","text":"HOTRO ORD-2026-88 lỗi pin"}}
                ]}]}
                """);
        when(intake.processNativeWebhook(eq(ChannelCode.FACEBOOK), any()))
                .thenReturn(new WebhookInboundResponse(3L, "fb-ev", InboundProcessStatus.PROCESSED, false,
                        "TICKET_CREATED", 88L, "HD-2026-0088", 110L));
        smartService.receiveFacebook(triggered, sign(triggered));
        ArgumentCaptor<WebhookInboundRequest> captor = ArgumentCaptor.forClass(WebhookInboundRequest.class);
        verify(intake).processNativeWebhook(eq(ChannelCode.FACEBOOK), captor.capture());
        assertThat(captor.getValue().body()).isEqualTo("ORD-2026-88 lỗi pin");
        verify(provider).sendFacebook(eq("456"), contains("HD-2026-0088"));

        // 6. Follow-up message on open ticket does not require Quick Reply or HOTRO syntax.
        when(intake.hasOpenNativeTicket(ChannelCode.FACEBOOK, "fb:123:456")).thenReturn(true);
        when(intake.processNativeWebhook(eq(ChannelCode.FACEBOOK), any()))
                .thenReturn(new WebhookInboundResponse(4L, "fb-ev-2", InboundProcessStatus.PROCESSED, false,
                        "MESSAGE_APPENDED", 88L, "HD-2026-0088", 111L));
        byte[] followUp = bytes("""
                {"object":"page","entry":[{"id":"123","messaging":[
                  {"sender":{"id":"456"},"recipient":{"id":"123"},"message":{"mid":"m_f","text":"SĐT mình là 0901234567"}}
                ]}]}
                """);
        smartService.receiveFacebook(followUp, sign(followUp));
        verify(intake, times(2)).processNativeWebhook(eq(ChannelCode.FACEBOOK), any());
        verify(provider, times(2)).sendFacebook(eq("456"), anyString());
    }

    private static byte[] telegramCallback(long updateId, String callbackId, long userId, String data) {
        return bytes("""
                {"update_id":%d,"callback_query":{"id":"%s",
                  "from":{"id":%d,"is_bot":false,"first_name":"Lan"},
                  "message":{"message_id":90,"chat":{"id":%d,"type":"private"}},
                  "data":"%s"}}
                """.formatted(updateId, callbackId, userId, userId, data));
    }

    private static byte[] telegramPayload(long updateId, long messageId, long userId, String text) {
        return bytes("""
                {"update_id":%d,"message":{"message_id":%d,"date":1760000000,
                  "from":{"id":%d,"is_bot":false,"first_name":"Lan"},
                  "chat":{"id":%d,"type":"private"},"text":"%s"}}
                """.formatted(updateId, messageId, userId, userId, text));
    }

    private static byte[] bytes(String value) { return value.getBytes(StandardCharsets.UTF_8); }

    private static String sign(byte[] body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(bytes("app-secret"), "HmacSHA256"));
        return "sha256=" + HexFormat.of().formatHex(mac.doFinal(body));
    }
}
