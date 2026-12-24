package com.helpdesk.modules.ticket.adapter;

import com.helpdesk.common.integration.SocialIntegrationSettings;
import com.helpdesk.common.integration.SocialProviderClient;
import com.helpdesk.modules.identity.entity.ChannelAccount;
import com.helpdesk.modules.identity.entity.ChannelCode;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.service.ConversationLookupService;
import com.helpdesk.modules.ticket.entity.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Objects;

@Component
public class RoutedOutboundChannelAdapter implements OutboundChannelAdapter {
    private static final Logger log = LoggerFactory.getLogger(RoutedOutboundChannelAdapter.class);
    private final ConversationLookupService conversations;
    private final IdentityDirectoryService identity;
    private final SocialIntegrationSettings settings;
    private final SocialProviderClient provider;
    private final SimulatedOutboundChannelAdapter simulator = new SimulatedOutboundChannelAdapter();

    public RoutedOutboundChannelAdapter(ConversationLookupService conversations, IdentityDirectoryService identity,
                                        SocialIntegrationSettings settings, SocialProviderClient provider) {
        this.conversations = conversations;
        this.identity = identity;
        this.settings = settings;
        this.provider = provider;
    }

    @Override
    public String nativeProvider(Ticket ticket) {
        if (ticket.getConversationId() == null) return null;
        return conversations.findRoute(ticket.getConversationId())
                .flatMap(route -> identity.findChannelAccountById(route.channelAccountId()))
                .filter(account -> Objects.equals(account.getChannel().getId(), ticket.getChannelId()))
                .map(account -> {
                    if (SocialIntegrationSettings.FACEBOOK_ACCOUNT.equalsIgnoreCase(account.getAccountCode())
                            && account.getChannel().getCode() == ChannelCode.FACEBOOK) return "FACEBOOK";
                    if (SocialIntegrationSettings.TELEGRAM_ACCOUNT.equalsIgnoreCase(account.getAccountCode())
                            && account.getChannel().getCode() == ChannelCode.TELEGRAM) return "TELEGRAM";
                    return null;
                }).orElse(null);
    }

    @Override
    public MessageDeliveryStatus deliver(Ticket ticket, TicketMessage message) {
        if (ticket.getConversationId() == null) return simulator.deliver(ticket, message);
        var route = conversations.findRoute(ticket.getConversationId()).orElse(null);
        if (route == null) return MessageDeliveryStatus.FAILED;
        ChannelAccount account = identity.findChannelAccountById(route.channelAccountId()).orElse(null);
        if (account == null || !Objects.equals(account.getChannel().getId(), ticket.getChannelId())) {
            return MessageDeliveryStatus.FAILED;
        }
        boolean facebook = SocialIntegrationSettings.FACEBOOK_ACCOUNT.equalsIgnoreCase(account.getAccountCode());
        boolean telegram = SocialIntegrationSettings.TELEGRAM_ACCOUNT.equalsIgnoreCase(account.getAccountCode());
        if (!facebook && !telegram) {
            return account.getChannel().getCode() == ChannelCode.TELEGRAM
                    ? MessageDeliveryStatus.FAILED : simulator.deliver(ticket, message);
        }
        if (!account.isActive() || !account.getChannel().isActive()
                || message.getVisibility() != MessageVisibility.PUBLIC || message.getDirection() != MessageDirection.OUTBOUND) {
            return MessageDeliveryStatus.FAILED;
        }
        String prefix = facebook ? "fb:" + settings.pageId() + ":" : "tg:" + settings.botId() + ":";
        String thread = route.externalThreadId();
        if (thread == null || !thread.startsWith(prefix)) return MessageDeliveryStatus.FAILED;
        String recipient = thread.substring(prefix.length());
        if (!SocialIntegrationSettings.numericId(recipient)) return MessageDeliveryStatus.FAILED;
        boolean sent = facebook
                ? settings.facebookConfigured() && account.getChannel().getCode() == ChannelCode.FACEBOOK
                    && provider.sendFacebook(recipient, message.getBody())
                : settings.telegramConfigured() && account.getChannel().getCode() == ChannelCode.TELEGRAM
                    && provider.sendTelegram(recipient, message.getBody());
        return sent ? MessageDeliveryStatus.SENT : MessageDeliveryStatus.FAILED;
    }

    public void notifyStatusChange(Ticket ticket, TicketStatus newStatus) {
        if (ticket == null || (newStatus != TicketStatus.RESOLVED && newStatus != TicketStatus.CANCELLED)) {
            return;
        }
        if (ticket.getConversationId() == null) {
            return;
        }
        var route = conversations.findRoute(ticket.getConversationId()).orElse(null);
        if (route == null) {
            return;
        }
        ChannelAccount account = identity.findChannelAccountById(route.channelAccountId()).orElse(null);
        if (account == null || !Objects.equals(account.getChannel().getId(), ticket.getChannelId())) {
            return;
        }
        boolean facebook = SocialIntegrationSettings.FACEBOOK_ACCOUNT.equalsIgnoreCase(account.getAccountCode());
        boolean telegram = SocialIntegrationSettings.TELEGRAM_ACCOUNT.equalsIgnoreCase(account.getAccountCode());
        if ((!facebook && !telegram) || !account.isActive() || !account.getChannel().isActive()) {
            return;
        }
        String prefix = facebook ? "fb:" + settings.pageId() + ":" : "tg:" + settings.botId() + ":";
        String thread = route.externalThreadId();
        if (thread == null || !thread.startsWith(prefix)) {
            return;
        }
        String recipient = thread.substring(prefix.length());
        if (!SocialIntegrationSettings.numericId(recipient)) {
            return;
        }
        String text = newStatus == TicketStatus.RESOLVED
                ? "Yêu cầu hỗ trợ mã " + ticket.getTicketCode()
                    + " đã được đánh dấu Đã giải quyết. Nếu vẫn cần hỗ trợ thêm, bạn có thể nhắn tiếp tại đây."
                : "Yêu cầu hỗ trợ mã " + ticket.getTicketCode() + " đã được hủy."
                    + (facebook
                        ? " Nếu cần hỗ trợ mới, vui lòng nhắn: HOTRO <mô tả vấn đề>."
                        : " Nếu cần hỗ trợ mới, bạn có thể bấm /start để chọn chủ đề.");
        try {
            if (facebook && settings.facebookConfigured() && account.getChannel().getCode() == ChannelCode.FACEBOOK) {
                provider.sendFacebook(recipient, text);
            } else if (telegram && settings.telegramConfigured() && account.getChannel().getCode() == ChannelCode.TELEGRAM) {
                provider.sendTelegram(recipient, text);
            }
        } catch (RuntimeException ex) {
            log.warn("Failed sending social status notification for ticketCode={} status={}: {}",
                    ticket.getTicketCode(), newStatus, ex.getClass().getSimpleName());
        }
    }
}
