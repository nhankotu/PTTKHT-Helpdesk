package com.helpdesk.modules.store;

import com.helpdesk.common.security.SecurityUtils;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class StoreChatController {
    private final StoreChatService chat;
    public StoreChatController(StoreChatService chat) { this.chat = chat; }

    public record ChatQuestion(@NotNull UUID requestId, @PositiveOrZero long lastId,
           @NotBlank @Size(max=400) String question, @Size(max=100) String viewingId, boolean resume) {}
    public record ChatTurn(long id, String conversationId, String question, String answer, String productId,
                           String outcome, String citations, Long ticketId, String ticketStatus, long sentMs, Long endedMs, Integer aiRating) {}
    public record ChatHistory(List<ChatTurn> turns, long nowMs, boolean more) {}

    private String guest(HttpServletRequest request, HttpServletResponse response) {
        return "guest:" + HexFormat.of().formatHex(GuestIdentity.get(request, response));
    }

    @GetMapping("/guest/chat")
    public ChatHistory guestHistory(HttpServletRequest request, HttpServletResponse response,
                                   @RequestParam(required=false) Long before) {
        return chat.history(guest(request, response), before);
    }

    @PostMapping(value="/guest/chat", consumes="application/json")
    public ChatHistory guestSend(HttpServletRequest request, @Valid @RequestBody ChatQuestion body) {
        return chat.send(guest(request, null), null, body);
    }

    @GetMapping("/customer/chat")
    public ChatHistory history(@RequestParam(required=false) Long before) {
        return chat.history("user:" + SecurityUtils.requireCurrentPrincipal().userId(), before);
    }

    @PostMapping(value="/customer/chat", consumes="application/json")
    public ChatHistory send(@Valid @RequestBody ChatQuestion body) {
        var principal = SecurityUtils.requireCurrentPrincipal();
        return chat.send("user:" + principal.userId(), principal, body);
    }

    public record FinishChat(@NotNull UUID conversationId, @Positive long lastId,
                             @Min(1) @Max(5) Integer rating) {}

    @PostMapping(value="/guest/chat/finish", consumes="application/json")
    public ChatHistory finishGuest(HttpServletRequest request, @Valid @RequestBody FinishChat body) {
        return chat.finish(guest(request, null), body);
    }

    @PostMapping(value="/customer/chat/finish", consumes="application/json")
    public ChatHistory finish(@Valid @RequestBody FinishChat body) {
        return chat.finish("user:" + SecurityUtils.requireCurrentPrincipal().userId(), body);
    }

    public record ChatClaim(@NotNull UUID conversationId) {}

    @PostMapping(value="/customer/chat/claim", consumes="application/json")
    public ChatHistory claim(HttpServletRequest request, @Valid @RequestBody ChatClaim claim) {
        return chat.claim(guest(request, null), SecurityUtils.requireCurrentPrincipal(), claim.conversationId());
    }
}
