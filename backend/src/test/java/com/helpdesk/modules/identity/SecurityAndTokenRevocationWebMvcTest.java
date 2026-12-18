package com.helpdesk.modules.identity;

import com.helpdesk.common.config.ClockConfig;
import com.helpdesk.common.exception.GlobalExceptionHandler;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.common.security.JwtAuthenticationFilter;
import com.helpdesk.common.security.JwtProperties;
import com.helpdesk.common.security.JwtTokenProvider;
import com.helpdesk.common.security.SecurityConfig;
import com.helpdesk.common.security.TokenRevocationChecker;
import com.helpdesk.modules.identity.controller.AuthController;
import com.helpdesk.modules.identity.dto.AvailabilityResponse;
import com.helpdesk.modules.identity.service.AuthService;
import com.helpdesk.modules.routing.controller.RoutingController;
import com.helpdesk.modules.routing.service.RoutingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mapping.PropertyReferenceException;
import org.springframework.data.util.TypeInformation;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {RoutingController.class, AuthController.class})
@Import({
        ClockConfig.class,
        GlobalExceptionHandler.class,
        SecurityConfig.class,
        JwtTokenProvider.class,
        JwtAuthenticationFilter.class,
        SecurityAndTokenRevocationWebMvcTest.JwtPropsConfig.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=TestSecretKeyMustBeAtLeast32BytesLongForHS256Algorithm!",
        "app.jwt.access-token-expiration-seconds=3600",
        "app.jwt.refresh-token-expiration-seconds=86400",
        "app.swagger.public=false"
})
class SecurityAndTokenRevocationWebMvcTest {

    @EnableConfigurationProperties(JwtProperties.class)
    static class JwtPropsConfig {
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private TokenRevocationChecker tokenRevocationChecker;

    @MockitoBean
    private RoutingService routingService;

    @MockitoBean
    private AuthService authService;

    @Test
    @DisplayName("ISS-06: AGENT gọi GET /api/v1/routing/tickets/10/classifications được phép trả 200 OK")
    void agentAllowedOnRoutingClassificationsHistory() throws Exception {
        when(tokenRevocationChecker.isAccessTokenActive(anyLong(), anyInt())).thenReturn(true);
        when(routingService.listTicketClassifications(any(), anyLong())).thenReturn(List.of());

        String agentToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null, 0)
        );

        mockMvc.perform(get("/api/v1/routing/tickets/10/classifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + agentToken))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON));
    }

    @Test
    @DisplayName("ISS-07: JWT có tokenVersion không khớp bị từ chối với 401 UNAUTHORIZED")
    void revokedTokenVersionReturns401() throws Exception {
        when(tokenRevocationChecker.isAccessTokenActive(12L, 0)).thenReturn(false);

        String staleToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(12L, "agent@ex.com", Set.of("AGENT"), Set.of(2L), null, 0)
        );

        mockMvc.perform(get("/api/v1/routing/tickets/10/classifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staleToken))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    @DisplayName("ISS-17: ADMIN gọi PATCH /api/v1/auth/me/availability thành công 200 OK")
    void adminAllowedOnAvailabilityEndpoint() throws Exception {
        when(tokenRevocationChecker.isAccessTokenActive(1L, 0)).thenReturn(true);
        when(authService.updateAvailability(1L, true))
                .thenReturn(new AvailabilityResponse(1L, true, Instant.parse("2026-11-22T05:00:00Z")));

        String adminToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(1L, "admin@ex.com", Set.of("ADMIN"), Set.of(), null, 0)
        );

        mockMvc.perform(patch("/api/v1/auth/me/availability")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "isAvailable": true }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(1))
                .andExpect(jsonPath("$.isAvailable").value(true));
    }

    @Test
    @DisplayName("ISS-12: PropertyReferenceException trả 400 VALIDATION_ERROR RFC 7807 thay vì 500")
    void invalidSortFieldThrowsPropertyReferenceReturns400() throws Exception {
        when(tokenRevocationChecker.isAccessTokenActive(1L, 0)).thenReturn(true);
        when(routingService.listReviewQueue(any(), any()))
                .thenThrow(new PropertyReferenceException("invalidField", TypeInformation.of(Object.class), List.of()));

        String supToken = jwtTokenProvider.generateAccessToken(
                new HelpdeskUserPrincipal(1L, "sup@ex.com", Set.of("SUPERVISOR"), Set.of(2L), null, 0)
        );

        mockMvc.perform(get("/api/v1/routing/review-queue?sort=invalidField,desc")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + supToken))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("ISS-13: Khi app.swagger.public=false, GET /v3/api-docs không được mở công khai (401)")
    void swaggerDocsBlockedWhenSwaggerPublicIsFalse() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isUnauthorized());
    }
}
