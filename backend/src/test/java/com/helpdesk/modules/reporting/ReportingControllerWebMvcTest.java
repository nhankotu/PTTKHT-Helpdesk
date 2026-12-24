package com.helpdesk.modules.reporting;

import com.helpdesk.common.config.ClockConfig;
import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.exception.GlobalExceptionHandler;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.common.security.JwtAuthenticationFilter;
import com.helpdesk.common.security.JwtProperties;
import com.helpdesk.common.security.JwtTokenProvider;
import com.helpdesk.common.security.SecurityConfig;
import com.helpdesk.modules.reporting.controller.ReportingController;
import com.helpdesk.modules.reporting.dto.ReportingDtos.CsatMetricsDto;
import com.helpdesk.modules.reporting.dto.ReportingDtos.ReportOverviewDto;
import com.helpdesk.modules.reporting.dto.ReportingDtos.ReportPeriodDto;
import com.helpdesk.modules.reporting.dto.ReportingDtos.ReportScopeDto;
import com.helpdesk.modules.reporting.dto.ReportingDtos.SlaMetricsDto;
import com.helpdesk.modules.reporting.dto.ReportingDtos.TicketMetricsDto;
import com.helpdesk.modules.reporting.service.ReportingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ReportingController.class)
@Import({
        ClockConfig.class,
        GlobalExceptionHandler.class,
        SecurityConfig.class,
        JwtTokenProvider.class,
        JwtAuthenticationFilter.class,
        ReportingControllerWebMvcTest.JwtPropsConfig.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=TestOnlySuperSecretKeyForOmnichannelHelpdeskPlatform2026!",
        "app.jwt.access-token-expiration-seconds=3600",
        "app.jwt.refresh-token-expiration-seconds=604800"
})
class ReportingControllerWebMvcTest {

    @EnableConfigurationProperties(JwtProperties.class)
    static class JwtPropsConfig {
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private ReportingService reportingService;

    @Test
    @DisplayName("UC08-E1: Chưa đăng nhập gọi /api/v1/reports/overview nhận 401 UNAUTHORIZED")
    void unauthenticatedReturns401() throws Exception {
        mockMvc.perform(get("/api/v1/reports/overview"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    @DisplayName("UC08-E1: AGENT hoặc CUSTOMER gọi /api/v1/reports/overview bị chặn 403 FORBIDDEN")
    void nonSupervisorOrAdminReturns403() throws Exception {
        String agentToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(3L, "agent@helpdesk.local", Set.of("AGENT"), Set.of(1L), null)
        );
        mockMvc.perform(get("/api/v1/reports/overview")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("UC08-E1: Tham số days ngoài biên trả 422 INVALID_REPORT_DAYS chuẩn RFC 7807")
    void invalidDaysReturns422() throws Exception {
        String supervisorToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(1L, "supervisor@helpdesk.local", Set.of("SUPERVISOR"), Set.of(), null)
        );
        when(reportingService.getOverview(any(), eq(0), isNull()))
                .thenThrow(BusinessException.unprocessable(ErrorCode.INVALID_REPORT_DAYS, "days ngoài biên"));

        mockMvc.perform(get("/api/v1/reports/overview?days=0")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + supervisorToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REPORT_DAYS"));
    }

    @Test
    @DisplayName("UC08: SUPERVISOR gọi /api/v1/reports/overview?days=30 nhận 200 OK kèm 3 khối KPI")
    void supervisorGetsOverview200() throws Exception {
        String supervisorToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(1L, "supervisor@helpdesk.local", Set.of("SUPERVISOR"), Set.of(), null)
        );
        ReportOverviewDto dto = new ReportOverviewDto(
                new ReportPeriodDto(30, Instant.parse("2026-11-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z"), "Asia/Ho_Chi_Minh"),
                new ReportScopeDto(null, "Toàn hệ thống"),
                new TicketMetricsDto(10, 3, List.of(), List.of()),
                new SlaMetricsDto(600.0, 3600.0, 95.0, 20, 19, 1, List.of()),
                new CsatMetricsDto(4.75, 8, List.of())
        );
        when(reportingService.getOverview(any(), eq(30), isNull())).thenReturn(dto);

        mockMvc.perform(get("/api/v1/reports/overview?days=30")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + supervisorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scope.teamName").value("Toàn hệ thống"))
                .andExpect(jsonPath("$.ticketMetrics.totalTickets").value(10))
                .andExpect(jsonPath("$.slaMetrics.complianceRatePercent").value(95.0))
                .andExpect(jsonPath("$.csatMetrics.averageScore").value(4.75));
    }
}
