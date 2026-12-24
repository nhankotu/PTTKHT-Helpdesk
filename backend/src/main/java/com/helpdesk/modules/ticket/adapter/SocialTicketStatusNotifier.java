package com.helpdesk.modules.ticket.adapter;

import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.event.TicketStatusChangedEvent;
import com.helpdesk.modules.ticket.repository.TicketRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class SocialTicketStatusNotifier {
    private static final Logger log = LoggerFactory.getLogger(SocialTicketStatusNotifier.class);
    private final TicketRepository ticketRepository;
    private final RoutedOutboundChannelAdapter outboundAdapter;

    public SocialTicketStatusNotifier(TicketRepository ticketRepository, RoutedOutboundChannelAdapter outboundAdapter) {
        this.ticketRepository = ticketRepository;
        this.outboundAdapter = outboundAdapter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onTicketStatusChanged(TicketStatusChangedEvent event) {
        if (event == null || (event.newStatus() != TicketStatus.RESOLVED && event.newStatus() != TicketStatus.CANCELLED)) {
            return;
        }
        try {
            ticketRepository.findById(event.ticketId())
                    .ifPresent(ticket -> outboundAdapter.notifyStatusChange(ticket, event.newStatus()));
        } catch (RuntimeException ex) {
            log.warn("Failed handling social status notification for ticketId={}: {}",
                    event.ticketId(), ex.getClass().getSimpleName());
        }
    }
}
