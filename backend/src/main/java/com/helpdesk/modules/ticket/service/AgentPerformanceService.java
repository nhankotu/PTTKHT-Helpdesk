package com.helpdesk.modules.ticket.service;

import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository;
import com.helpdesk.modules.ticket.dto.Performance.AgentPerformance;
import org.springframework.stereotype.Service;
import java.time.*;

@Service
public class AgentPerformanceService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private final AgentPerformanceRepository performance;
    private final Clock clock;

    public AgentPerformanceService(AgentPerformanceRepository performance, Clock clock) {
        this.performance = performance;
        this.clock = clock;
    }

    public AgentPerformance load(long agentId, YearMonth month) {
        LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
        YearMonth period = month == null ? YearMonth.from(today) : month;
        return performance.load(agentId,
                today.atStartOfDay(VIETNAM).toInstant(), today.plusDays(1).atStartOfDay(VIETNAM).toInstant(),
                period.atDay(1).atStartOfDay(VIETNAM).toInstant(),
                period.plusMonths(1).atDay(1).atStartOfDay(VIETNAM).toInstant());
    }
}
