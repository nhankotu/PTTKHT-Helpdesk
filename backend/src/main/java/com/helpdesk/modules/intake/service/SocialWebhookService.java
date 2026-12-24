package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.common.integration.SocialProviderClient;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookInboundResponse;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebhookSender;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts;
import com.helpdesk.modules.knowledge.rag.pipeline.RagPipeline;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class SocialWebhookService {
    private static final Logger log = LoggerFactory.getLogger(SocialWebhookService.class);
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern SMALL_TALK_PATTERN = Pattern.compile(
            "^(xin chao|chao|chao ban|chao shop|hello|hi|hey|alo|test|ok|oke|vang|uh|u|cam on|cam on shop|thanks|thank you)[!.?\\s]*$"
    );
    private static final Pattern HANDOFF_PATTERN = Pattern.compile(
            ".*\\b(hoan tien|khieu nai|boi thuong|bi loi|bi hong|tru tien|mat tien|doi may|otp|mat khau|ma don|hd-|don hang|ton kho|con hang|het hang)\\b.*"
    );

    static final List<List<String>> TELEGRAM_MENU_ROWS = List.of(
            List.of("Đơn hàng & Đổi trả", "Bảo hành & Kỹ thuật"),
            List.of("Thanh toán", "Gặp nhân viên")
    );

    private static final Map<String, String> MENU_PROMPTS = Map.of(
            "Đơn hàng & Đổi trả",
            "Bạn đang cần hỗ trợ Đơn hàng & Đổi trả. Vui lòng nhắn mã đơn hàng (hoặc SĐT đặt hàng) kèm vấn đề bạn gặp phải để nhân viên kiểm tra ngay.",
            "Bảo hành & Kỹ thuật",
            "Bạn đang cần hỗ trợ Bảo hành & Kỹ thuật. Vui lòng nhắn tên sản phẩm, mã đơn hàng (nếu có) và mô tả lỗi gặp phải.",
            "Thanh toán",
            "Bạn đang cần hỗ trợ Thanh toán. Vui lòng nhắn mã đơn hàng (nếu có) và vấn đề thanh toán để nhân viên hỗ trợ.",
            "Gặp nhân viên",
            "Vui lòng mô tả ngắn gọn vấn đề bạn cần hỗ trợ (kèm mã đơn hàng hoặc SĐT nếu có), hệ thống sẽ tạo yêu cầu và chuyển tới nhân viên ngay."
    );

    private static final String WELCOME_MESSAGE =
            "Chào bạn! CellphoneHUST Helpdesk có thể hỗ trợ bạn:\n"
                    + "• Hỏi nhanh chính sách đổi trả, giao hàng, bảo hành\n"
                    + "• Hoặc chọn chủ đề bên dưới để gửi yêu cầu cho nhân viên hỗ trợ.";

    private final SocialIntegrationSettings settings;
    private final ObjectMapper mapper;
    private final IntakeService intake;
    private final SocialProviderClient providerClient;
    private final RagPipeline ragPipeline;

    public SocialWebhookService(SocialIntegrationSettings settings, ObjectMapper mapper, IntakeService intake) {
        this(settings, mapper, intake, null, (RagPipeline) null);
    }

    @Autowired
    public SocialWebhookService(
            SocialIntegrationSettings settings,
            ObjectMapper mapper,
            IntakeService intake,
            SocialProviderClient providerClient,
            ObjectProvider<RagPipeline> ragPipelineProvider
    ) {
        this(settings, mapper, intake, providerClient, ragPipelineProvider != null ? ragPipelineProvider.getIfAvailable() : null);
    }

    SocialWebhookService(
            SocialIntegrationSettings settings,
            ObjectMapper mapper,
            IntakeService intake,
            SocialProviderClient providerClient,
            RagPipeline ragPipeline
    ) {
        this.settings = settings;
        this.mapper = mapper;
        this.intake = intake;
        this.providerClient = providerClient;
        this.ragPipeline = ragPipeline;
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
                if (!intake.hasOpenNativeTicket(ChannelCode.FACEBOOK, thread)
                        && tryDeflect(ChannelCode.FACEBOOK, sender, text)) {
                    continue;
                }
                String messageId = "fb:" + settings.pageId() + ":" + digest(mid);
                WebhookInboundResponse response = intake.processNativeWebhook(ChannelCode.FACEBOOK, new WebhookInboundRequest(
                        SocialIntegrationSettings.FACEBOOK_ACCOUNT, messageId, thread, messageId,
                        new WebhookSender(thread, "Messenger " + sender, null, null), null, text,
                        timestamp(event.path("timestamp").asLong(), true)));
                sendAutoAckIfCreated(ChannelCode.FACEBOOK, sender, response);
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
        boolean hasOpen = intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, thread);
        if (!hasOpen && handleTelegramMenuOrDeflect(chatId, text)) {
            return;
        }

        String name = (from.path("first_name").asText() + " " + from.path("last_name").asText()).strip();
        if (name.isBlank()) name = "Telegram " + chatId;
        if (name.length() > 150) name = name.substring(0, name.offsetByCodePoints(0, Math.min(75, name.codePointCount(0, name.length()))));
        WebhookInboundResponse response = intake.processNativeWebhook(ChannelCode.TELEGRAM, new WebhookInboundRequest(
                SocialIntegrationSettings.TELEGRAM_ACCOUNT, "tg:" + settings.botId() + ":" + updateId,
                thread, thread + ":" + messageId, new WebhookSender(thread, name, null, null),
                null, text, timestamp(msg.path("date").asLong(), false)));
        sendAutoAckIfCreated(ChannelCode.TELEGRAM, chatId, response);
    }

    private boolean handleTelegramMenuOrDeflect(String chatId, String rawText) {
        if (providerClient == null) {
            return false;
        }
        String trimmed = rawText.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.equals("/start") || lower.startsWith("/start ") || lower.equals("/help") || lower.startsWith("/help ")) {
            sendTelegramMenuSafe(chatId, WELCOME_MESSAGE);
            return true;
        }
        String prompt = MENU_PROMPTS.get(trimmed);
        if (prompt != null) {
            sendTelegramMenuSafe(chatId, prompt);
            return true;
        }
        return tryDeflect(ChannelCode.TELEGRAM, chatId, trimmed);
    }

    private boolean tryDeflect(ChannelCode channel, String recipientId, String rawText) {
        if (providerClient == null) {
            return false;
        }
        String normalized = normalizeVietnamese(rawText);
        if (SMALL_TALK_PATTERN.matcher(normalized).matches()) {
            String reply = channel == ChannelCode.TELEGRAM
                    ? WELCOME_MESSAGE
                    : "Chào bạn! Bạn có thể hỏi nhanh chính sách đổi trả, giao hàng, bảo hành hoặc mô tả vấn đề kèm mã đơn hàng/SĐT để nhân viên CellphoneHUST hỗ trợ nhé.";
            if (channel == ChannelCode.TELEGRAM) {
                sendTelegramMenuSafe(recipientId, reply);
            } else {
                sendFacebookSafe(recipientId, reply);
            }
            return true;
        }

        if (HANDOFF_PATTERN.matcher(normalized).matches() || ragPipeline == null) {
            return false;
        }

        try {
            RagContracts.Draft draft = ragPipeline
                    .customerAnswer(rawText, List.of(new RagContracts.Source("question", rawText)))
                    .draft();
            if (draft == null) {
                return false;
            }
            if (draft.decision() == RagContracts.Decision.ANSWER
                    && draft.citations() != null
                    && !draft.citations().isEmpty()
                    && draft.text() != null
                    && !draft.text().isBlank()) {
                String codes = draft.citations().stream()
                        .map(RagContracts.Evidence::articleCode)
                        .distinct()
                        .collect(Collectors.joining(", "));
                String answerText = draft.text().trim()
                        + "\n\n(Nguồn tham khảo: " + codes + ")"
                        + "\nNếu cần nhân viên hỗ trợ thêm, hãy mô tả chi tiết vấn đề"
                        + (channel == ChannelCode.TELEGRAM ? " hoặc chọn 'Gặp nhân viên'." : ".");
                sendReplySafe(channel, recipientId, answerText);
                return true;
            }
            if (draft.decision() == RagContracts.Decision.ASK_CLARIFICATION
                    && draft.text() != null
                    && !draft.text().isBlank()) {
                sendReplySafe(channel, recipientId, draft.text().trim());
                return true;
            }
        } catch (RuntimeException ex) {
            log.warn("Social AI deflection failed for channel {}, falling back to ticket creation: {}", channel, ex.getClass().getSimpleName());
        }
        return false;
    }

    private void sendAutoAckIfCreated(ChannelCode channel, String recipientId, WebhookInboundResponse response) {
        if (providerClient == null || response == null || response.duplicate()) {
            return;
        }
        if ("TICKET_CREATED".equals(response.action()) && response.ticketCode() != null && !response.ticketCode().isBlank()) {
            String ack = "Đã tiếp nhận yêu cầu hỗ trợ mã " + response.ticketCode()
                    + ". Nhân viên CellphoneHUST sẽ phản hồi bạn trong thời gian sớm nhất.";
            sendReplySafe(channel, recipientId, ack);
        }
    }

    private void sendReplySafe(ChannelCode channel, String recipientId, String text) {
        if (channel == ChannelCode.TELEGRAM) {
            sendTelegramSafe(recipientId, text);
        } else {
            sendFacebookSafe(recipientId, text);
        }
    }

    private void sendTelegramMenuSafe(String chatId, String text) {
        try {
            providerClient.sendTelegramWithKeyboard(chatId, text, TELEGRAM_MENU_ROWS);
        } catch (RuntimeException ex) {
            log.warn("Failed sending Telegram menu message: {}", ex.getClass().getSimpleName());
        }
    }

    private void sendTelegramSafe(String chatId, String text) {
        try {
            providerClient.sendTelegram(chatId, text);
        } catch (RuntimeException ex) {
            log.warn("Failed sending Telegram reply: {}", ex.getClass().getSimpleName());
        }
    }

    private void sendFacebookSafe(String recipientId, String text) {
        try {
            providerClient.sendFacebook(recipientId, text);
        } catch (RuntimeException ex) {
            log.warn("Failed sending Facebook reply: {}", ex.getClass().getSimpleName());
        }
    }

    private static String normalizeVietnamese(String value) {
        String lower = value.trim().toLowerCase(Locale.ROOT).replace('đ', 'd');
        String decomposed = Normalizer.normalize(lower, Normalizer.Form.NFD);
        return COMBINING_MARKS.matcher(decomposed).replaceAll("").replaceAll("\\s+", " ");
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
