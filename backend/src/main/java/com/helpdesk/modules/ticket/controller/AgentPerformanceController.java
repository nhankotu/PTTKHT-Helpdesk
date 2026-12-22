package com.helpdesk.modules.ticket.controller;

import com.helpdesk.common.security.SecurityUtils;
import com.helpdesk.modules.ticket.service.AgentPerformanceService;
import com.helpdesk.modules.ticket.dto.Performance.AgentPerformance;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.YearMonth;

@RestController
public class AgentPerformanceController {
    private final AgentPerformanceService performance;
    public AgentPerformanceController(AgentPerformanceService performance) {
        this.performance = performance;
    }

    @GetMapping("/api/v1/tickets/me/performance")
    @PreAuthorize("hasRole('AGENT')")
    public AgentPerformance myPerformance(
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        return performance.load(SecurityUtils.requireCurrentPrincipal().userId(), month);
    }
}
