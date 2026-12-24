package com.helpdesk.modules.intake.controller;

import com.helpdesk.modules.intake.service.SocialWebhookService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/webhooks")
@Tag(name = "Native social webhooks")
public class NativeSocialWebhookController {
    private final SocialWebhookService service;

    public NativeSocialWebhookController(SocialWebhookService service) { this.service = service; }

    @GetMapping(value = "/facebook/messenger", produces = MediaType.TEXT_PLAIN_VALUE)
    @Operation(summary = "Xác minh callback Facebook Fanpage")
    public String verifyFacebook(@RequestParam("hub.mode") String mode,
                                 @RequestParam("hub.verify_token") String token,
                                 @RequestParam("hub.challenge") String challenge) {
        return service.verifyFacebook(mode, token, challenge);
    }

    @PostMapping(value = "/facebook/messenger", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.TEXT_PLAIN_VALUE)
    @Operation(summary = "Tiếp nhận Messenger Fanpage bằng chữ ký Meta")
    public String facebook(@RequestBody byte[] body,
                           @RequestHeader(value = "X-Hub-Signature-256", required = false) String signature) {
        service.receiveFacebook(body, signature);
        return "OK";
    }

    @PostMapping(value = "/telegram/bot", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.TEXT_PLAIN_VALUE)
    @Operation(summary = "Tiếp nhận Telegram Bot bằng webhook secret")
    public String telegram(@RequestBody byte[] body,
                           @RequestHeader(value = "X-Telegram-Bot-Api-Secret-Token", required = false) String secret) {
        service.receiveTelegram(body, secret);
        return "OK";
    }
}
