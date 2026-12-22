package com.helpdesk.modules.ticket.dto;

import java.util.List;

public final class Performance {
    private Performance() {}
    public record DailyResolutions(int day, long count) {}

    public record AgentPerformance(long resolvedToday, long resolvedMonth, long onTime,
                                   long withDeadline, long ratingCount, Double averageRating,
                                   List<DailyResolutions> daily) {}
}
