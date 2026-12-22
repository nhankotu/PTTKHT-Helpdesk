package com.helpdesk.modules.ticket.dto;

public interface HandoffTurn {
    Long getId();
    String getCustomerName();
    String getQuestion();
    String getAnswer();
    String getProductId();
    Long getSentMs();
}
