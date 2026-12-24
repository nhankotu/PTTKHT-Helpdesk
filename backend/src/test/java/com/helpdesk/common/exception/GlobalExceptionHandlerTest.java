package com.helpdesk.common.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.ProblemDetail;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler(
            Clock.fixed(Instant.parse("2026-12-24T05:00:00Z"), ZoneOffset.UTC)
    );

    @Test
    void returnsNotFoundForMissingResource() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/does-not-exist");
        ProblemDetail pd = handler.handleNoResourceFound(
                new NoResourceFoundException(HttpMethod.GET, "/api/v1/does-not-exist"),
                request
        );

        assertThat(pd.getStatus()).isEqualTo(404);
        assertThat(pd.getProperties()).containsEntry("errorCode", ErrorCode.RESOURCE_NOT_FOUND.name());
        assertThat(pd.getInstance()).hasToString("/api/v1/does-not-exist");
    }

    @Test
    void returnsBadRequestForMissingQueryParameter() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/webhooks/facebook/messenger");
        ProblemDetail pd = handler.handleMissingParameter(
                new MissingServletRequestParameterException("hub.mode", "String"),
                request
        );

        assertThat(pd.getStatus()).isEqualTo(400);
        assertThat(pd.getProperties()).containsEntry("errorCode", ErrorCode.VALIDATION_ERROR.name());
        assertThat(pd.getDetail()).contains("hub.mode");
    }

    @Test
    void returnsMethodNotAllowedForUnsupportedHttpMethod() {
        MockHttpServletRequest request = new MockHttpServletRequest("DELETE", "/api/v1/webhooks/facebook/messenger");
        ProblemDetail pd = handler.handleMethodNotSupported(
                new HttpRequestMethodNotSupportedException("DELETE"),
                request
        );

        assertThat(pd.getStatus()).isEqualTo(405);
        assertThat(pd.getProperties()).containsEntry("errorCode", ErrorCode.VALIDATION_ERROR.name());
    }
}
