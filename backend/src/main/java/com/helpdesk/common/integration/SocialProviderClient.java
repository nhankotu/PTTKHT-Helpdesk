package com.helpdesk.common.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Calls only fixed official hosts; no retry on ambiguous provider sends. */
@Component
public class SocialProviderClient {
    private final SocialIntegrationSettings settings;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4)).followRedirects(HttpClient.Redirect.NEVER).build();

    public SocialProviderClient(SocialIntegrationSettings settings, ObjectMapper mapper) {
        this.settings = settings;
        this.mapper = mapper;
    }

    public record QuickReplyButton(String title, String payload) {}

    public boolean sendFacebook(String recipient, String text) {
        if (!settings.facebookConfigured() || !SocialIntegrationSettings.numericId(recipient)
                || !validText(text, 2000)) return false;
        return graph("/" + settings.pageId() + "/messages", Map.of(
                "recipient", Map.of("id", recipient),
                "messaging_type", "RESPONSE",
                "message", Map.of("text", text)))
                .filter(result -> result.path("message_id").isTextual()
                        && !result.path("message_id").asText().isBlank()
                        && !result.has("error")).isPresent();
    }

    public boolean sendFacebookQuickReplies(String recipient, String text, List<QuickReplyButton> replies) {
        if (replies == null || replies.isEmpty()) {
            return sendFacebook(recipient, text);
        }
        if (!settings.facebookConfigured() || !SocialIntegrationSettings.numericId(recipient)
                || !validText(text, 2000)) return false;
        List<Map<String, String>> quickReplies = replies.stream()
                .map(btn -> Map.of(
                        "content_type", "text",
                        "title", btn.title(),
                        "payload", btn.payload()))
                .toList();
        return graph("/" + settings.pageId() + "/messages", Map.of(
                "recipient", Map.of("id", recipient),
                "messaging_type", "RESPONSE",
                "message", Map.of(
                        "text", text,
                        "quick_replies", quickReplies)))
                .filter(result -> result.path("message_id").isTextual()
                        && !result.path("message_id").asText().isBlank()
                        && !result.has("error")).isPresent();
    }

    public boolean sendTelegram(String chat, String text) {
        if (!settings.telegramConfigured() || !SocialIntegrationSettings.numericId(chat)
                || !validText(text, 4096)) return false;
        return telegram("sendMessage", Map.of("chat_id", chat, "text", text))
                .filter(result -> result.path("message_id").isIntegralNumber()).isPresent();
    }

    public record InlineButton(String text, String callbackData) {}

    public boolean sendTelegramWithKeyboard(String chat, String text, List<List<String>> rows) {
        if (rows == null || rows.isEmpty()) {
            return sendTelegram(chat, text);
        }
        if (!settings.telegramConfigured() || !SocialIntegrationSettings.numericId(chat)
                || !validText(text, 4096)) return false;
        List<List<Map<String, String>>> keyboard = rows.stream()
                .map(row -> row.stream().map(label -> Map.of("text", label)).toList())
                .toList();
        return telegram("sendMessage", Map.of(
                "chat_id", chat,
                "text", text,
                "reply_markup", Map.of(
                        "keyboard", keyboard,
                        "resize_keyboard", true
                )))
                .filter(result -> result.path("message_id").isIntegralNumber()).isPresent();
    }

    public boolean sendTelegramInlineKeyboard(String chat, String text, List<List<InlineButton>> rows) {
        if (rows == null || rows.isEmpty()) {
            return sendTelegram(chat, text);
        }
        if (!settings.telegramConfigured() || !SocialIntegrationSettings.numericId(chat)
                || !validText(text, 4096)) return false;
        List<List<Map<String, String>>> inlineKeyboard = rows.stream()
                .map(row -> row.stream()
                        .map(btn -> Map.of("text", btn.text(), "callback_data", btn.callbackData()))
                        .toList())
                .toList();
        return telegram("sendMessage", Map.of(
                "chat_id", chat,
                "text", text,
                "reply_markup", Map.of("inline_keyboard", inlineKeyboard)))
                .filter(result -> result.path("message_id").isIntegralNumber()).isPresent();
    }

    public boolean answerTelegramCallback(String callbackQueryId, String text) {
        if (!settings.telegramConfigured() || callbackQueryId == null || callbackQueryId.isBlank()) {
            return false;
        }
        Map<String, Object> body = (text != null && !text.isBlank())
                ? Map.of("callback_query_id", callbackQueryId, "text", text)
                : Map.of("callback_query_id", callbackQueryId);
        return request("https://api.telegram.org/bot" + settings.botToken() + "/answerCallbackQuery", null, body)
                .filter(result -> result.path("ok").asBoolean(false))
                .isPresent();
    }

    public boolean clearTelegramReplyKeyboard(String chat, String text) {
        if (!settings.telegramConfigured() || !SocialIntegrationSettings.numericId(chat)
                || !validText(text, 4096)) return false;
        return telegram("sendMessage", Map.of(
                "chat_id", chat,
                "text", text,
                "reply_markup", Map.of("remove_keyboard", true)))
                .filter(result -> result.path("message_id").isIntegralNumber()).isPresent();
    }

    // These calls read provider identity and webhook status without sending a test message.
    public boolean facebookPageTokenValid() {
        return settings.facebookConfigured() && graph("/me?fields=id", null)
                .filter(result -> settings.pageId().equals(result.path("id").asText())).isPresent();
    }

    public boolean telegramBotTokenValid() {
        return settings.telegramConfigured() && telegram("getMe", null)
                .filter(result -> settings.botId().equals(result.path("id").asText())
                        && result.path("is_bot").asBoolean(false)).isPresent();
    }

    public Optional<Boolean> telegramWebhookMatches() {
        String expected = settings.callbackUrl(SocialIntegrationSettings.TELEGRAM_PATH);
        if (!settings.telegramConfigured() || expected == null) return Optional.empty();
        return telegram("getWebhookInfo", null)
                .map(result -> expected.equals(result.path("url").asText()));
    }

    private Optional<JsonNode> graph(String path, Map<String, ?> body) {
        return request("https://graph.facebook.com/" + settings.graphVersion() + path, settings.pageToken(), body);
    }

    private Optional<JsonNode> telegram(String method, Map<String, ?> body) {
        return request("https://api.telegram.org/bot" + settings.botToken() + "/" + method, null, body)
                .filter(result -> result.path("ok").asBoolean(false))
                .map(result -> result.path("result")).filter(JsonNode::isObject);
    }

    private Optional<JsonNode> request(String url, String bearer, Map<String, ?> body) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(10))
                    .header("Accept", "application/json");
            if (bearer != null) builder.header("Authorization", "Bearer " + bearer);
            if (body == null) builder.GET();
            else builder.header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
            HttpResponse<String> response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) return Optional.empty();
            JsonNode json = mapper.readTree(response.body());
            return Optional.ofNullable(json).filter(JsonNode::isObject);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (IOException | IllegalArgumentException ex) {
            // Never include the URL, provider response, token or message content in logs.
            return Optional.empty();
        }
    }

    private static boolean validText(String text, int limit) {
        return text != null && !text.isBlank() && text.codePointCount(0, text.length()) <= limit;
    }
}
