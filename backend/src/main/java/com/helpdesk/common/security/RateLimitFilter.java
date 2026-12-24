package com.helpdesk.common.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.helpdesk.common.exception.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Lightweight fixed-window (60s) rate limiter for sensitive public endpoints (UC01-E3).
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_SECONDS = 60L;
    private static final int MAX_BUCKETS = 10_000;

    private record Rule(String bucket, int limitPerMinute) {}
    private static final class WindowCounter {
        final long windowStartEpochSec;
        final AtomicInteger count = new AtomicInteger(0);

        WindowCounter(long windowStartEpochSec) {
            this.windowStartEpochSec = windowStartEpochSec;
        }
    }

    private final boolean enabled;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final ConcurrentHashMap<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public RateLimitFilter(
            @Value("${app.rate-limit.enabled:true}") boolean enabled,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.enabled = enabled;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!enabled || !HttpMethod.POST.matches(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }
        Rule rule = matchRule(request.getRequestURI());
        if (rule == null) {
            filterChain.doFilter(request, response);
            return;
        }

        long nowSec = clock.instant().getEpochSecond();
        if (counters.size() > MAX_BUCKETS) {
            counters.entrySet().removeIf(e -> nowSec - e.getValue().windowStartEpochSec >= WINDOW_SECONDS);
        }

        String key = rule.bucket() + ":" + resolveClientIp(request);
        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || nowSec - existing.windowStartEpochSec >= WINDOW_SECONDS) {
                return new WindowCounter(nowSec);
            }
            return existing;
        });

        int current = counter.count.incrementAndGet();
        if (current > rule.limitPerMinute()) {
            long retryAfter = Math.max(1L, WINDOW_SECONDS - (nowSec - counter.windowStartEpochSec));
            writeRateLimited(request, response, retryAfter);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private static Rule matchRule(String uri) {
        if (uri == null) return null;
        if ("/api/v1/auth/login".equals(uri)) {
            return new Rule("auth_login", 20);
        }
        if ("/api/v1/intake/web-requests".equals(uri)) {
            return new Rule("web_intake", 20);
        }
        if ("/api/v1/guest/chat".equals(uri)) {
            return new Rule("guest_chat", 30);
        }
        if (uri.startsWith("/api/v1/webhooks/")) {
            return new Rule("webhooks", 120);
        }
        return null;
    }

    private static String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            String first = (comma >= 0 ? forwarded.substring(0, comma) : forwarded).trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        String remote = request.getRemoteAddr();
        return (remote != null && !remote.isBlank()) ? remote : "unknown";
    }

    private void writeRateLimited(
            HttpServletRequest request,
            HttpServletResponse response,
            long retryAfterSeconds
    ) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");

        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                HttpStatus.TOO_MANY_REQUESTS,
                "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau " + retryAfterSeconds + " giây."
        );
        pd.setTitle(HttpStatus.TOO_MANY_REQUESTS.getReasonPhrase());
        pd.setType(URI.create("https://helpdesk.local/errors/rate-limit-exceeded"));
        pd.setInstance(URI.create(request.getRequestURI()));
        pd.setProperty("errorCode", ErrorCode.RATE_LIMIT_EXCEEDED.name());
        pd.setProperty("timestamp", Instant.now(clock).toString());
        pd.setProperty("traceId", "req-" + UUID.randomUUID().toString().substring(0, 8));
        objectMapper.writeValue(response.getWriter(), pd);
    }
}
