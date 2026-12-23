package com.helpdesk.common.integration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;

/** Server-only credentials; never serialize this class or include credentials in logs. */
@Component
public class SocialIntegrationSettings {
    public static final String FACEBOOK_ACCOUNT = "FB_MESSENGER_NATIVE";
    public static final String TELEGRAM_ACCOUNT = "TELEGRAM_BOT_MAIN";
    public static final String FACEBOOK_PATH = "/api/v1/webhooks/facebook/messenger";
    public static final String TELEGRAM_PATH = "/api/v1/webhooks/telegram/bot";

    private final String pageId, pageToken, appSecret, verifyToken, graphVersion;
    private final String botToken, telegramSecret, publicBaseUrl;

    public SocialIntegrationSettings(
            @Value("${app.social.facebook.page-id:}") String pageId,
            @Value("${app.social.facebook.page-token:}") String pageToken,
            @Value("${app.social.facebook.app-secret:}") String appSecret,
            @Value("${app.social.facebook.verify-token:}") String verifyToken,
            @Value("${app.social.facebook.graph-version:v27.0}") String graphVersion,
            @Value("${app.social.telegram.bot-token:}") String botToken,
            @Value("${app.social.telegram.webhook-secret:}") String telegramSecret,
            @Value("${app.social.public-base-url:}") String publicBaseUrl) {
        this.pageId = pageId.trim();
        this.pageToken = pageToken.trim();
        this.appSecret = appSecret.trim();
        this.verifyToken = verifyToken.trim();
        this.graphVersion = graphVersion.trim();
        this.botToken = botToken.trim();
        this.telegramSecret = telegramSecret.trim();
        this.publicBaseUrl = validBase(publicBaseUrl);
    }

    public boolean facebookConfigured() {
        return numericId(pageId) && !pageToken.isBlank() && !appSecret.isBlank() && !verifyToken.isBlank()
                && graphVersion.matches("v[0-9]{1,3}\\.[0-9]{1,2}");
    }

    public boolean telegramConfigured() {
        return botToken.matches("[0-9]{1,20}:[A-Za-z0-9_-]{1,200}")
                && telegramSecret.matches("[A-Za-z0-9_-]{1,256}");
    }

    public String pageId() { return pageId; }
    public String pageToken() { return pageToken; }
    public String appSecret() { return appSecret; }
    public String verifyToken() { return verifyToken; }
    public String graphVersion() { return graphVersion; }
    public String botToken() { return botToken; }
    public String telegramSecret() { return telegramSecret; }
    public String botId() { return telegramConfigured() ? botToken.substring(0, botToken.indexOf(':')) : ""; }

    public String callbackUrl(String path) { return publicBaseUrl.isEmpty() ? null : publicBaseUrl + path; }

    public static boolean numericId(String value) { return value != null && value.matches("[0-9]{1,20}"); }
    public static boolean nativeAccount(String code) {
        return FACEBOOK_ACCOUNT.equalsIgnoreCase(code) || TELEGRAM_ACCOUNT.equalsIgnoreCase(code);
    }

    private static String validBase(String value) {
        try {
            URI uri = URI.create(value.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null
                    || !(uri.getPath().isEmpty() || "/".equals(uri.getPath()))) return "";
            return value.trim().replaceAll("/+$", "");
        } catch (IllegalArgumentException e) { return ""; }
    }
}
