package com.helpdesk.modules.ticket.event;

public record CustomerRepliedEvent(Long ticketId, Long agentId, Long messageId) {}
