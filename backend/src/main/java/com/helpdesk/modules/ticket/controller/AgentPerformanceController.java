package com.helpdesk.modules.ticket.controller;

import com.helpdesk.common.security.SecurityUtils;
import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository;
import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository.AgentPerformance;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;

@RestController
public class AgentPerformanceController {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private final AgentPerformanceRepository performance;
    private final Clock clock;

    public AgentPerformanceController(AgentPerformanceRepository performance, Clock clock) {
        this.performance = performance;
        this.clock = clock;
    }

    @GetMapping("/api/v1/tickets/me/performance")
    @PreAuthorize("hasRole('AGENT')")
    public AgentPerformance myPerformance(
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
        YearMonth period = month == null ? YearMonth.from(today) : month;
        return performance.load(SecurityUtils.requireCurrentPrincipal().userId(),
                today.atStartOfDay(VIETNAM).toInstant(), today.plusDays(1).atStartOfDay(VIETNAM).toInstant(),
                period.atDay(1).atStartOfDay(VIETNAM).toInstant(),
                period.plusMonths(1).atDay(1).atStartOfDay(VIETNAM).toInstant());
    }
}
