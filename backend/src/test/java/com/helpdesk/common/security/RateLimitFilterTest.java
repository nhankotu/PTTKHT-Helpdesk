package com.helpdesk.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {

    @Test
    void enforcesLimitAndReturns429WithRetryAfterThenResetsAfterWindow() throws Exception {
        AtomicReference<Instant> currentTime = new AtomicReference<>(Instant.parse("2026-12-24T07:00:00Z"));
        Clock mutableClock = new Clock() {
            @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return currentTime.get(); }
        };

        RateLimitFilter filter = new RateLimitFilter(true, new ObjectMapper(), mutableClock);

        for (int i = 0; i < 20; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/auth/login");
            req.addHeader("X-Forwarded-For", "203.0.113.10");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }

        // 21st request within the same 60s window must return 429
        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        blockedReq.addHeader("X-Forwarded-For", "203.0.113.10");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, new MockFilterChain());

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isNotBlank();
        assertThat(blockedRes.getContentAsString()).contains(ErrorCode.RATE_LIMIT_EXCEEDED.name());

        // Different IP is unaffected
        MockHttpServletRequest otherIpReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        otherIpReq.addHeader("X-Forwarded-For", "203.0.113.11");
        MockHttpServletResponse otherIpRes = new MockHttpServletResponse();
        filter.doFilter(otherIpReq, otherIpRes, new MockFilterChain());
        assertThat(otherIpRes.getStatus()).isEqualTo(200);

        // After 61 seconds the window resets
        currentTime.set(currentTime.get().plusSeconds(61));
        MockHttpServletRequest resetReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        resetReq.addHeader("X-Forwarded-For", "203.0.113.10");
        MockHttpServletResponse resetRes = new MockHttpServletResponse();
        filter.doFilter(resetReq, resetRes, new MockFilterChain());
        assertThat(resetRes.getStatus()).isEqualTo(200);
    }

    @Test
    void bypassesWhenDisabled() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(
                false,
                new ObjectMapper(),
                Clock.fixed(Instant.parse("2026-12-24T07:00:00Z"), ZoneOffset.UTC)
        );
        for (int i = 0; i < 25; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/intake/web-requests");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }
    }
}
