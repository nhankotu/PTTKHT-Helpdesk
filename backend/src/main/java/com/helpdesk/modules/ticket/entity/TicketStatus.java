package com.helpdesk.modules.ticket.entity;

public enum TicketStatus {
    NEW,
    IN_PROGRESS,
    RESOLVED,
    CLOSED,
    CANCELLED;

    public boolean isOpen() {
        return this != RESOLVED && this != CLOSED && this != CANCELLED;
    }

    public boolean isTerminal() {
        return this == CLOSED || this == CANCELLED;
    }
}
