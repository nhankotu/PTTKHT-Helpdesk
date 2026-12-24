package com.helpdesk.modules.intake.controller;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.common.integration.SocialProviderClient;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/social-integrations")
@PreAuthorize("hasRole('SUPERVISOR')")
@Tag(name = "Native social integrations")
public class SocialIntegrationAdminController {
    public record SocialIntegrationStatus(String provider, String accountCode, boolean configured, boolean active,
                                          String callbackPath, String callbackUrl) {}
    public record SocialIntegrationCheck(String provider, boolean tokenValid, Boolean webhookMatches, String message) {}

    private final SocialIntegrationSettings settings;
    private final SocialProviderClient client;
    private final IdentityDirectoryService identity;

    public SocialIntegrationAdminController(SocialIntegrationSettings settings, SocialProviderClient client,
                                            IdentityDirectoryService identity) {
        this.settings = settings;
        this.client = client;
        this.identity = identity;
    }

    @GetMapping
    @Operation(summary = "Xem cấu hình kênh xã hội (không trả thông tin bí mật)")
    public List<SocialIntegrationStatus> list() {
        return List.of(status(true), status(false));
    }

    @PostMapping("/{provider}/check")
    @Operation(summary = "Kiểm tra token và cấu hình webhook chỉ đọc")
    public SocialIntegrationCheck check(@PathVariable String provider) {
        boolean facebook = "FACEBOOK".equals(provider);
        if (!facebook && !"TELEGRAM".equals(provider)) throw BusinessException.notFound("Provider", provider);
        SocialIntegrationStatus status = status(facebook);
        if (!status.configured() || !status.active()) {
            return new SocialIntegrationCheck(provider, false, null, "Cần cấu hình backend và bật tài khoản kênh.");
        }
        boolean valid = facebook ? client.facebookPageTokenValid() : client.telegramBotTokenValid();
        Boolean matches = !facebook && valid ? client.telegramWebhookMatches().orElse(null) : null;
        String message = !valid ? "Không xác minh được token hoặc kết nối API nhà cung cấp."
                : facebook ? "Token đúng Fanpage. Hãy gửi tin Messenger để kiểm tra webhook."
                : Boolean.TRUE.equals(matches) ? "Token hợp lệ, URL webhook Telegram trùng cấu hình."
                : Boolean.FALSE.equals(matches) ? "Token hợp lệ, URL webhook Telegram chưa đúng."
                : "Token hợp lệ; chưa xác minh được URL webhook.";
        return new SocialIntegrationCheck(provider, valid, matches, message);
    }

    private SocialIntegrationStatus status(boolean facebook) {
        String account = facebook ? SocialIntegrationSettings.FACEBOOK_ACCOUNT : SocialIntegrationSettings.TELEGRAM_ACCOUNT;
        String path = facebook ? SocialIntegrationSettings.FACEBOOK_PATH : SocialIntegrationSettings.TELEGRAM_PATH;
        return new SocialIntegrationStatus(facebook ? "FACEBOOK" : "TELEGRAM", account,
                facebook ? settings.facebookConfigured() : settings.telegramConfigured(),
                identity.findActiveChannelAccount(account).isPresent(), path, settings.callbackUrl(path));
    }
}
