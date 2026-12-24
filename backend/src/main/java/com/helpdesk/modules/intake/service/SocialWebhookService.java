package com.helpdesk.modules.intake.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.common.integration.SocialProviderClient;
import com.helpdesk.common.integration.SocialProviderClient.InlineButton;
import com.helpdesk.common.integration.SocialProviderClient.QuickReplyButton;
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
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class SocialWebhookService {
    private static final Logger log = LoggerFactory.getLogger(SocialWebhookService.class);
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern SMALL_TALK_PATTERN = Pattern.compile(
            "^(xin chao|chao|chao ban|chao shop|hello|hi|hey|alo|test|ok|oke|vang|uh|u|cam on|cam on shop|thanks|thank you)[!.?\\s]*$"
    );
    private static final Pattern FB_TRIGGER_PATTERN = Pattern.compile(
            "^\\s*(?:#|/)?(?:hotro|ho\\s+tro|hỗ\\s+trợ)(?:\\s*:\\s*|\\s+)(.+)$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE | Pattern.DOTALL
    );

    private static final Duration PENDING_TOPIC_TTL = Duration.ofMinutes(15);
    private static final int MAX_PENDING_TOPICS = 10_000;

    static final List<List<InlineButton>> TELEGRAM_INLINE_MENU = List.of(
            List.of(
                    new InlineButton("📦 Đơn hàng & Giao nhận", "topic:ORDER"),
                    new InlineButton("🔧 Bảo hành & Kỹ thuật", "topic:TECHNICAL")
            ),
            List.of(
                    new InlineButton("💳 Thanh toán & Hóa đơn", "topic:PAYMENT"),
                    new InlineButton("👤 Tài khoản & Đăng nhập", "topic:ACCOUNT")
            )
    );

    static final List<List<InlineButton>> TELEGRAM_CANCEL_MENU = List.of(
            List.of(new InlineButton("✕ Hủy", "topic:CANCEL"))
    );

    static final List<QuickReplyButton> FACEBOOK_QUICK_REPLIES = List.of(
            new QuickReplyButton("📦 Đơn hàng", "topic:ORDER"),
            new QuickReplyButton("🔧 Kỹ thuật", "topic:TECHNICAL"),
            new QuickReplyButton("💳 Thanh toán", "topic:PAYMENT"),
            new QuickReplyButton("👤 Tài khoản", "topic:ACCOUNT")
    );

    static final List<QuickReplyButton> FACEBOOK_CANCEL_QUICK_REPLIES = List.of(
            new QuickReplyButton("✕ Hủy", "topic:CANCEL")
    );

    private static final Map<String, String> TOPIC_LABELS = Map.of(
            "topic:ORDER", "Đơn hàng & Giao nhận",
            "topic:TECHNICAL", "Bảo hành & Kỹ thuật",
            "topic:PAYMENT", "Thanh toán & Hóa đơn",
            "topic:ACCOUNT", "Tài khoản & Đăng nhập"
    );

    private static final String WELCOME_MESSAGE =
            "Chào bạn! CellphoneHUST Helpdesk có thể hỗ trợ bạn:\n"
                    + "• Hỏi nhanh chính sách đổi trả, giao hàng, bảo hành\n"
                    + "• Hoặc bấm chọn 1 chủ đề bên dưới để mở yêu cầu hỗ trợ (tránh nhập nhầm tạo ticket).";

    private static final String TELEGRAM_CHOOSE_MENU_MESSAGE =
            "Để tránh tạo yêu cầu nhầm khi nhắn tin, vui lòng bấm chọn 1 chủ đề bên dưới trước khi gửi mô tả vấn đề.\n"
                    + "(Bạn cũng có thể hỏi nhanh chính sách đổi trả, giao hàng, bảo hành để được giải đáp tự động.)";

    private static final String FACEBOOK_GUIDE_MESSAGE =
            "Chào bạn! Để tránh tạo yêu cầu hỗ trợ nhầm khi nhắn tin, vui lòng bấm chọn 1 chủ đề bên dưới rồi gửi mô tả vấn đề.\n"
                    + "Hoặc gửi theo cú pháp: HOTRO <mô tả vấn đề> (hệ thống sẽ tự động phân loại).";

    record PendingTopic(String label, String categoryCode, Instant expiresAt) {}

    private final SocialIntegrationSettings settings;
    private final ObjectMapper mapper;
    private final IntakeService intake;
    private final SocialProviderClient providerClient;
    private final RagPipeline ragPipeline;
    private final ConcurrentHashMap<String, PendingTopic> pendingTopics = new ConcurrentHashMap<>();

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
                if (!settings.pageId().equals(recipient) || settings.pageId().equals(sender)
                        || !SocialIntegrationSettings.numericId(sender) || msg.path("is_echo").asBoolean()) continue;

                String thread = "fb:" + settings.pageId() + ":" + sender;
                String quickReplyPayload = msg.path("quick_reply").path("payload").asText();
                String postbackPayload = event.path("postback").path("payload").asText();
                String actionPayload = !quickReplyPayload.isBlank() ? quickReplyPayload : postbackPayload;
                if (providerClient != null && !actionPayload.isBlank()) {
                    if (handleFacebookTopicAction(sender, thread, actionPayload)) {
                        continue;
                    }
                }

                String mid = msg.path("mid").asText();
                String text = msg.path("text").asText();
                if (mid.isBlank() || !validText(text)) continue;

                String trimmed = text.trim();
                String subject = null;
                String ticketBody = trimmed;
                String categoryCodeHint = null;
                boolean hasOpen = intake.hasOpenNativeTicket(ChannelCode.FACEBOOK, thread);
                if (!hasOpen && providerClient != null) {
                    PendingTopic pending = consumeValidPending(thread);
                    if (pending != null) {
                        subject = truncate("[" + pending.label() + "] " + trimmed, 240);
                        ticketBody = trimmed;
                        categoryCodeHint = pending.categoryCode();
                    } else {
                        String triggered = extractFacebookTriggerBody(text);
                        if (triggered == null) {
                            handleFacebookUntriggered(sender, trimmed);
                            continue;
                        }
                        ticketBody = triggered;
                    }
                }

                String messageId = "fb:" + settings.pageId() + ":" + digest(mid);
                WebhookInboundRequest request = new WebhookInboundRequest(
                        SocialIntegrationSettings.FACEBOOK_ACCOUNT, messageId, thread, messageId,
                        new WebhookSender(thread, "Messenger " + sender, null, null), subject, ticketBody,
                        timestamp(event.path("timestamp").asLong(), true));
                WebhookInboundResponse response = categoryCodeHint != null
                        ? intake.processNativeWebhook(ChannelCode.FACEBOOK, request, categoryCodeHint)
                        : intake.processNativeWebhook(ChannelCode.FACEBOOK, request);
                sendAutoAckIfCreated(ChannelCode.FACEBOOK, sender, response);
            }
        }
    }

    public void receiveTelegram(byte[] body, String secret) {
        if (!settings.telegramConfigured() || !same(settings.telegramSecret(), secret) || body.length > 1_048_576) {
            throw invalidSignature();
        }
        JsonNode root = parse(body);
        JsonNode callback = root.path("callback_query");
        if (callback.isObject()) {
            handleTelegramCallback(callback);
            return;
        }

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
        String trimmed = text.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (providerClient != null
                && (lower.equals("/start") || lower.startsWith("/start ") || lower.equals("/help") || lower.startsWith("/help "))) {
            pendingTopics.remove(thread);
            clearTelegramReplyKeyboardSafe(chatId, "Đang mở menu hỗ trợ...");
            sendTelegramInlineSafe(chatId, WELCOME_MESSAGE, TELEGRAM_INLINE_MENU);
            return;
        }

        String subject = null;
        String categoryCodeHint = null;
        boolean hasOpen = intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, thread);
        if (!hasOpen && providerClient != null) {
            PendingTopic pending = consumeValidPending(thread);
            if (pending == null) {
                handleTelegramWithoutPendingTopic(chatId, trimmed);
                return;
            }
            subject = truncate("[" + pending.label() + "] " + trimmed, 240);
            categoryCodeHint = pending.categoryCode();
        }

        String name = (from.path("first_name").asText() + " " + from.path("last_name").asText()).strip();
        if (name.isBlank()) name = "Telegram " + chatId;
        if (name.length() > 150) name = name.substring(0, name.offsetByCodePoints(0, Math.min(75, name.codePointCount(0, name.length()))));
        WebhookInboundRequest request = new WebhookInboundRequest(
                SocialIntegrationSettings.TELEGRAM_ACCOUNT, "tg:" + settings.botId() + ":" + updateId,
                thread, thread + ":" + messageId, new WebhookSender(thread, name, null, null),
                subject, trimmed, timestamp(msg.path("date").asLong(), false));
        WebhookInboundResponse response = categoryCodeHint != null
                ? intake.processNativeWebhook(ChannelCode.TELEGRAM, request, categoryCodeHint)
                : intake.processNativeWebhook(ChannelCode.TELEGRAM, request);
        sendAutoAckIfCreated(ChannelCode.TELEGRAM, chatId, response);
    }

    private void handleTelegramCallback(JsonNode callback) {
        String callbackId = callback.path("id").asText();
        String data = callback.path("data").asText();
        JsonNode from = callback.path("from");
        JsonNode chat = callback.path("message").path("chat");
        String chatId = chat.path("id").asText();
        if (callbackId.isBlank() || !"private".equals(chat.path("type").asText())
                || !chatId.equals(from.path("id").asText()) || from.path("is_bot").asBoolean()
                || !SocialIntegrationSettings.numericId(chatId)) {
            return;
        }

        answerTelegramCallbackSafe(callbackId, null);
        if (providerClient == null) {
            return;
        }
        String thread = "tg:" + settings.botId() + ":" + chatId;
        if ("topic:CANCEL".equals(data)) {
            pendingTopics.remove(thread);
            sendTelegramInlineSafe(chatId, "Đã hủy tạo yêu cầu. Khi cần hỗ trợ, bạn hãy chọn lại chủ đề bên dưới:", TELEGRAM_INLINE_MENU);
            return;
        }
        String label = TOPIC_LABELS.get(data);
        if (label == null) {
            return;
        }
        if (intake.hasOpenNativeTicket(ChannelCode.TELEGRAM, thread)) {
            pendingTopics.remove(thread);
            sendTelegramSafe(chatId, "Bạn đang có một yêu cầu hỗ trợ đang mở. Hãy nhắn trực tiếp nội dung cần trao đổi với nhân viên tại đây nhé.");
            return;
        }
        pruneExpiredPending();
        String categoryCode = data.substring("topic:".length());
        pendingTopics.put(thread, new PendingTopic(label, categoryCode, Instant.now().plus(PENDING_TOPIC_TTL)));
        String prompt = "Bạn đã chọn: " + label + ".\n"
                + "Vui lòng nhắn mô tả vấn đề kèm mã đơn hàng hoặc SĐT (nếu có) — tin nhắn tiếp theo sẽ tạo Ticket hỗ trợ.";
        sendTelegramInlineSafe(chatId, prompt, TELEGRAM_CANCEL_MENU);
    }

    private boolean handleFacebookTopicAction(String senderId, String thread, String payload) {
        if ("topic:CANCEL".equals(payload)) {
            pendingTopics.remove(thread);
            sendFacebookQuickRepliesSafe(senderId,
                    "Đã hủy tạo yêu cầu. Khi cần hỗ trợ, bạn hãy chọn lại chủ đề bên dưới:",
                    FACEBOOK_QUICK_REPLIES);
            return true;
        }
        String label = TOPIC_LABELS.get(payload);
        if (label == null) {
            return false;
        }
        if (intake.hasOpenNativeTicket(ChannelCode.FACEBOOK, thread)) {
            pendingTopics.remove(thread);
            sendFacebookSafe(senderId,
                    "Bạn đang có một yêu cầu hỗ trợ đang mở. Hãy nhắn trực tiếp nội dung cần trao đổi với nhân viên tại đây nhé.");
            return true;
        }
        pruneExpiredPending();
        String categoryCode = payload.substring("topic:".length());
        pendingTopics.put(thread, new PendingTopic(label, categoryCode, Instant.now().plus(PENDING_TOPIC_TTL)));
        String prompt = "Bạn đã chọn: " + label + ".\n"
                + "Vui lòng nhắn mô tả vấn đề kèm mã đơn hàng hoặc SĐT (nếu có) — tin nhắn tiếp theo sẽ tạo Ticket hỗ trợ.";
        sendFacebookQuickRepliesSafe(senderId, prompt, FACEBOOK_CANCEL_QUICK_REPLIES);
        return true;
    }

    private void handleTelegramWithoutPendingTopic(String chatId, String trimmed) {
        String normalized = normalizeVietnamese(trimmed);
        if (!SMALL_TALK_PATTERN.matcher(normalized).matches() && trimmed.length() >= 6) {
            String ragReply = tryRagAnswer(trimmed);
            if (ragReply != null) {
                sendTelegramInlineSafe(chatId,
                        ragReply + "\n\nNếu cần nhân viên hỗ trợ thêm, hãy bấm chọn chủ đề bên dưới để mở Ticket.",
                        TELEGRAM_INLINE_MENU);
                return;
            }
        }
        sendTelegramInlineSafe(chatId, TELEGRAM_CHOOSE_MENU_MESSAGE, TELEGRAM_INLINE_MENU);
    }

    private void handleFacebookUntriggered(String senderId, String trimmed) {
        String normalized = normalizeVietnamese(trimmed);
        if (!SMALL_TALK_PATTERN.matcher(normalized).matches() && trimmed.length() >= 6) {
            String ragReply = tryRagAnswer(trimmed);
            if (ragReply != null) {
                sendFacebookQuickRepliesSafe(senderId,
                        ragReply + "\n\nNếu cần nhân viên hỗ trợ thêm, hãy chọn chủ đề bên dưới hoặc nhắn: HOTRO <mô tả vấn đề>.",
                        FACEBOOK_QUICK_REPLIES);
                return;
            }
        }
        sendFacebookQuickRepliesSafe(senderId, FACEBOOK_GUIDE_MESSAGE, FACEBOOK_QUICK_REPLIES);
    }

    static String extractFacebookTriggerBody(String text) {
        if (text == null) {
            return null;
        }
        Matcher matcher = FB_TRIGGER_PATTERN.matcher(text);
        if (!matcher.matches()) {
            return null;
        }
        String content = matcher.group(1).trim();
        return content.length() >= 3 ? content : null;
    }

    private PendingTopic consumeValidPending(String thread) {
        PendingTopic pending = pendingTopics.remove(thread);
        if (pending == null || Instant.now().isAfter(pending.expiresAt())) {
            return null;
        }
        return pending;
    }

    private void pruneExpiredPending() {
        if (pendingTopics.size() <= MAX_PENDING_TOPICS) {
            return;
        }
        Instant now = Instant.now();
        pendingTopics.entrySet().removeIf(e -> now.isAfter(e.getValue().expiresAt()));
    }

    private String tryRagAnswer(String question) {
        if (ragPipeline == null) {
            return null;
        }
        try {
            RagContracts.Draft draft = ragPipeline
                    .customerAnswer(question, List.of(new RagContracts.Source("question", question)))
                    .draft();
            if (draft == null) {
                return null;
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
                return draft.text().trim() + "\n\n(Nguồn tham khảo: " + codes + ")";
            }
            if (draft.decision() == RagContracts.Decision.ASK_CLARIFICATION
                    && draft.text() != null
                    && !draft.text().isBlank()) {
                return draft.text().trim();
            }
        } catch (RuntimeException ex) {
            log.warn("Social AI deflection failed: {}", ex.getClass().getSimpleName());
        }
        return null;
    }

    private void sendAutoAckIfCreated(ChannelCode channel, String recipientId, WebhookInboundResponse response) {
        if (providerClient == null || response == null || response.duplicate()) {
            return;
        }
        if ("TICKET_CREATED".equals(response.action()) && response.ticketCode() != null && !response.ticketCode().isBlank()) {
            String ack = "Đã tiếp nhận yêu cầu hỗ trợ mã " + response.ticketCode()
                    + ". Bạn vui lòng chờ nhân viên CellphoneHUST hỗ trợ phản hồi trong thời gian sớm nhất.";
            if (channel == ChannelCode.TELEGRAM) {
                sendTelegramSafe(recipientId, ack);
            } else {
                sendFacebookSafe(recipientId, ack);
            }
        }
    }

    private void clearTelegramReplyKeyboardSafe(String chatId, String text) {
        try {
            providerClient.clearTelegramReplyKeyboard(chatId, text);
        } catch (RuntimeException ex) {
            log.warn("Failed clearing Telegram reply keyboard: {}", ex.getClass().getSimpleName());
        }
    }

    private void sendTelegramInlineSafe(String chatId, String text, List<List<InlineButton>> rows) {
        try {
            providerClient.sendTelegramInlineKeyboard(chatId, text, rows);
        } catch (RuntimeException ex) {
            log.warn("Failed sending Telegram inline menu message: {}", ex.getClass().getSimpleName());
        }
    }

    private void answerTelegramCallbackSafe(String callbackId, String text) {
        if (providerClient == null) return;
        try {
            providerClient.answerTelegramCallback(callbackId, text);
        } catch (RuntimeException ex) {
            log.warn("Failed answering Telegram callback: {}", ex.getClass().getSimpleName());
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

    private void sendFacebookQuickRepliesSafe(String recipientId, String text, List<QuickReplyButton> replies) {
        try {
            providerClient.sendFacebookQuickReplies(recipientId, text, replies);
        } catch (RuntimeException ex) {
            log.warn("Failed sending Facebook quick replies: {}", ex.getClass().getSimpleName());
        }
    }

    private static String truncate(String value, int maxLen) {
        if (value.length() <= maxLen) return value;
        return value.substring(0, maxLen).trim();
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
