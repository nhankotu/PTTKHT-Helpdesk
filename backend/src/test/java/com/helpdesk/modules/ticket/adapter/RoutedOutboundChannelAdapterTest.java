package com.helpdesk.modules.ticket.adapter;

import com.helpdesk.common.integration.*;
import com.helpdesk.modules.identity.entity.*;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.intake.service.ConversationLookupService;
import com.helpdesk.modules.ticket.entity.*;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class RoutedOutboundChannelAdapterTest {
    private final ConversationLookupService conversations = mock(ConversationLookupService.class);
    private final IdentityDirectoryService identity = mock(IdentityDirectoryService.class);
    private final SocialProviderClient provider = mock(SocialProviderClient.class);
    private final SocialIntegrationSettings settings = new SocialIntegrationSettings(
            "123", "page-token", "app-secret", "verify", "v27.0", "999:bot-token", "tg-secret", "");
    private final RoutedOutboundChannelAdapter adapter = new RoutedOutboundChannelAdapter(conversations, identity, settings, provider);
    private final Ticket ticket = mock(Ticket.class);
    private final TicketMessage message = mock(TicketMessage.class);

    private void route(ChannelCode channelCode, String accountCode, String thread) {
        Channel channel = mock(Channel.class);
        ChannelAccount account = mock(ChannelAccount.class);
        when(ticket.getConversationId()).thenReturn(11L);
        when(ticket.getChannelId()).thenReturn(12L);
        when(conversations.findRoute(11L)).thenReturn(Optional.of(new ConversationLookupService.Route(13L, thread)));
        when(identity.findChannelAccountById(13L)).thenReturn(Optional.of(account));
        when(account.getChannel()).thenReturn(channel);
        when(account.getAccountCode()).thenReturn(accountCode);
        when(account.isActive()).thenReturn(true);
        when(channel.isActive()).thenReturn(true);
        when(channel.getId()).thenReturn(12L);
        when(channel.getCode()).thenReturn(channelCode);
        when(message.getDirection()).thenReturn(MessageDirection.OUTBOUND);
        when(message.getVisibility()).thenReturn(MessageVisibility.PUBLIC);
        when(message.getBody()).thenReturn("Xin chào");
    }

    @Test
    void sendsViaCorrectPageRecipientAndFailsOnProviderError() {
        route(ChannelCode.FACEBOOK, SocialIntegrationSettings.FACEBOOK_ACCOUNT, "fb:123:456");
        when(provider.sendFacebook("456", "Xin chào")).thenReturn(true, false);
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.SENT);
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.FAILED);
        verify(provider, times(2)).sendFacebook("456", "Xin chào");
        verifyNoMoreInteractions(provider);
    }

    @Test
    void sendsTelegramOnlyForMatchingBotAndPublicMessage() {
        route(ChannelCode.TELEGRAM, SocialIntegrationSettings.TELEGRAM_ACCOUNT, "tg:999:777");
        when(provider.sendTelegram("777", "Xin chào")).thenReturn(true);
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.SENT);
        when(message.getVisibility()).thenReturn(MessageVisibility.INTERNAL);
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.FAILED);
        when(message.getVisibility()).thenReturn(MessageVisibility.PUBLIC);
        when(conversations.findRoute(11L)).thenReturn(Optional.of(new ConversationLookupService.Route(13L, "tg:888:777")));
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.FAILED);
        verify(provider).sendTelegram("777", "Xin chào");
        verifyNoMoreInteractions(provider);
    }

    @Test
    void legacyFacebookKeepsSimulation() {
        route(ChannelCode.FACEBOOK, "FB_PAGE_MAIN", "legacy");
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.SENT);
        when(message.getBody()).thenReturn(SimulatedOutboundChannelAdapter.FAILURE_MARKER);
        assertThat(adapter.deliver(ticket, message)).isEqualTo(MessageDeliveryStatus.FAILED);
        verifyNoInteractions(provider);
    }

    @Test
    void notifiesNativeChannelsOnResolvedAndCancelledOnly() {
        when(ticket.getTicketCode()).thenReturn("HD-2026-0001");

        route(ChannelCode.TELEGRAM, SocialIntegrationSettings.TELEGRAM_ACCOUNT, "tg:999:777");
        adapter.notifyStatusChange(ticket, TicketStatus.IN_PROGRESS);
        verifyNoInteractions(provider);

        adapter.notifyStatusChange(ticket, TicketStatus.RESOLVED);
        verify(provider).sendTelegram(eq("777"), contains("HD-2026-0001"));

        adapter.notifyStatusChange(ticket, TicketStatus.CANCELLED);
        verify(provider).sendTelegram(eq("777"), contains("/start"));

        route(ChannelCode.FACEBOOK, SocialIntegrationSettings.FACEBOOK_ACCOUNT, "fb:123:456");
        adapter.notifyStatusChange(ticket, TicketStatus.CANCELLED);
        verify(provider).sendFacebook(eq("456"), contains("HOTRO"));

        route(ChannelCode.FACEBOOK, "FB_PAGE_MAIN", "legacy");
        adapter.notifyStatusChange(ticket, TicketStatus.RESOLVED);
        verifyNoMoreInteractions(provider);
    }
}
