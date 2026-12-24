package com.helpdesk.modules.store;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

/** Read-only link for the shared queue. Never expose the chat transcript before assignment. */
@Entity
@Immutable
@Table(name = "store_chat_turn")
public class ChatHandoff {
    @Id private Long id;
    private Long ticketId;
    private String outcome;
}
