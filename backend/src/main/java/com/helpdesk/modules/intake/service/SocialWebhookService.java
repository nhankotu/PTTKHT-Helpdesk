package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookSender;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;

@Service
public class SocialWebhookService {
    private final SocialIntegrationSettings settings;
    private final ObjectMapper mapper;
    private final IntakeService intake;

    public SocialWebhookService(SocialIntegrationSettings settings, ObjectMapper mapper, IntakeService intake) {
        this.settings = settings;
        this.mapper = mapper;
        this.intake = intake;
    }

    public String verifyFacebook(String mode, String token, String challenge) {
        if (!settings.facebookConfigured() || !"subscribe".equals(mode)
                || !same(settings.verifyToken(), token) || challenge == null || challenge.isBlank() || challenge.length() > 512 || challenge.chars().anyMatch(Character::isISOControl)) {
            throw invalidSignature();
        }
        return challenge;
    }

    public void receiveFacebook(byte[] body, String signature) {
        if (!settings.facebookConfigured() || body.length > 1_048_576 || !verifyHmac(body, signature)) {
            throw invalidSignature();
        }
        JsonNode root = parse(body);
        if (!"page".equals(root.path("object").asText())) return;
        for (JsonNode entry : root.path("entry")) {
            if (!settings.pageId().equals(entry.path("id").asText())) continue;
            for (JsonNode event : entry.path("messaging")) {
                JsonNode msg = event.path("message");
                String sender = event.path("sender").path("id").asText();
                String recipient = event.path("recipient").path("id").asText();
                String mid = msg.path("mid").asText();
                String text = msg.path("text").asText();
                if (!settings.pageId().equals(recipient) || settings.pageId().equals(sender)
                        || !SocialIntegrationSettings.numericId(sender) || msg.path("is_echo").asBoolean()
                        || mid.isBlank() || !validText(text)) continue;
                String thread = "fb:" + settings.pageId() + ":" + sender;
                String messageId = "fb:" + settings.pageId() + ":" + digest(mid);
                intake.processNativeWebhook(ChannelCode.FACEBOOK, new WebhookInboundRequest(
                        SocialIntegrationSettings.FACEBOOK_ACCOUNT, messageId, thread, messageId,
                        new WebhookSender(thread, "Messenger " + sender, null, null), null, text,
                        timestamp(event.path("timestamp").asLong(), true)));
            }
        }
    }

    public void receiveTelegram(byte[] body, String secret) {
        if (!settings.telegramConfigured() || !same(settings.telegramSecret(), secret) || body.length > 1_048_576) {
            throw invalidSignature();
        }
        JsonNode root = parse(body);
        JsonNode msg = root.path("message");
        JsonNode chat = msg.path("chat");
        JsonNode from = msg.path("from");
        String chatId = chat.path("id").asText();
        String updateId = root.path("update_id").asText();
        String messageId = msg.path("message_id").asText();
        String text = msg.path("text").asText();
        if (!"private".equals(chat.path("type").asText()) || !chatId.equals(from.path("id").asText())
                || from.path("is_bot").asBoolean() || !SocialIntegrationSettings.numericId(chatId)
                || !SocialIntegrationSettings.numericId(updateId) || !SocialIntegrationSettings.numericId(messageId)
                || !validText(text)) return;
        String thread = "tg:" + settings.botId() + ":" + chatId;
        String name = (from.path("first_name").asText() + " " + from.path("last_name").asText()).strip();
        if (name.isBlank()) name = "Telegram " + chatId;
        if (name.length() > 150) name = name.substring(0, name.offsetByCodePoints(0, Math.min(75, name.codePointCount(0, name.length()))));
        intake.processNativeWebhook(ChannelCode.TELEGRAM, new WebhookInboundRequest(
                SocialIntegrationSettings.TELEGRAM_ACCOUNT, "tg:" + settings.botId() + ":" + updateId,
                thread, thread + ":" + messageId, new WebhookSender(thread, name, null, null),
                null, text, timestamp(msg.path("date").asLong(), false)));
    }

    private JsonNode parse(byte[] body) {
        try {
            JsonNode root = mapper.readTree(body);
            if (root != null && root.isObject()) return root;
        } catch (IOException ignored) { /* Do not log incoming content. */ }
        throw new BusinessException(HttpStatus.BAD_REQUEST, ErrorCode.MALFORMED_REQUEST, "Webhook JSON không hợp lệ.");
    }

    private boolean verifyHmac(byte[] body, String signature) {
        if (signature == null || !signature.matches("sha256=[0-9a-fA-F]{64}")) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(settings.appSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return MessageDigest.isEqual(mac.doFinal(body), HexFormat.of().parseHex(signature.substring(7)));
        } catch (GeneralSecurityException | IllegalArgumentException e) { return false; }
    }

    private static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) { throw new IllegalStateException("SHA-256 unavailable"); }
    }

    private static boolean same(String expected, String actual) {
        return actual != null && MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                actual.getBytes(StandardCharsets.UTF_8));
    }

    private static boolean validText(String text) { return !text.isBlank() && text.length() <= 10000; }

    private static Instant timestamp(long value, boolean millis) {
        try {
            if (value > 0) {
                Instant instant = millis ? Instant.ofEpochMilli(value) : Instant.ofEpochSecond(value);
                if (instant.isAfter(Instant.parse("2000-01-01T00:00:00Z")) && instant.isBefore(Instant.parse("2100-01-01T00:00:00Z"))) return instant;
            }
        } catch (RuntimeException ignored) { /* Use reception time on invalid dates. */ }
        return Instant.now();
    }

    private static BusinessException invalidSignature() {
        return new BusinessException(HttpStatus.UNAUTHORIZED, ErrorCode.INVALID_WEBHOOK_SIGNATURE,
                "Webhook chưa được cấu hình hoặc chữ ký không hợp lệ.");
    }
}
