package com.helpdesk.integration;

import com.helpdesk.modules.identity.dto.AuthResponse;
import com.helpdesk.modules.identity.dto.LoginRequest;
import com.helpdesk.modules.identity.dto.RegisterRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeResponse;
import com.helpdesk.modules.sla.service.SlaService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Explicit opt-in probes: HTTP/security/transactions with disposable MySQL; outbound channel mocked. */
class BusinessAuditMySqlProbe extends AbstractMySqlIntegrationTest {
    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate jdbc;
    @Autowired SlaService sla;
    @MockitoBean OutboundChannelAdapter outbound;

    @BeforeEach
    void deliverySucceedsByDefault() {
        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.SENT);
    }

    private HttpHeaders login(String email) {
        var response = http.postForEntity("/api/v1/auth/login", new LoginRequest(email, "Password123!"), AuthResponse.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(response.getBody().accessToken());
        return headers;
    }

    private WebIntakeRequest payload() {
        return new WebIntakeRequest("Audit support", "Audit business workflow", null, null, List.of());
    }

    private long createTicket(HttpHeaders owner) {
        HttpHeaders headers = new HttpHeaders();
        headers.putAll(owner);
        headers.set("Idempotency-Key", "audit-" + UUID.randomUUID());
        var response = http.postForEntity("/api/v1/intake/web-requests", new HttpEntity<>(payload(), headers), WebIntakeResponse.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        return response.getBody().ticketId();
    }

    @Test
    void replayEndpointMustEnforceOwnershipAsStatusEndpointDoes() {
        HttpHeaders owner = login("customer@helpdesk.local");
        String otherEmail = "audit-" + UUID.randomUUID() + "@test.local";
        var registered = http.postForEntity("/api/v1/auth/register",
                new RegisterRequest("Audit Other", otherEmail, "Password123!", "0900000000"), AuthResponse.class);
        assertThat(registered.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        HttpHeaders other = login(otherEmail);
        String key = "audit-replay-" + UUID.randomUUID();
        owner.set("Idempotency-Key", key);
        var created = http.postForEntity("/api/v1/intake/web-requests", new HttpEntity<>(payload(), owner), WebIntakeResponse.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        var denied = http.exchange("/api/v1/intake/web-requests/" + created.getBody().requestId(), HttpMethod.GET,
                new HttpEntity<>(other), String.class);
        assertThat(denied.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        other.set("Idempotency-Key", key);
        var replay = http.postForEntity("/api/v1/intake/web-requests", new HttpEntity<>(payload(), other), String.class);
        assertThat(replay.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void successfulExternalSendMustRemainSentAfterConcurrentVersionConflict() {
        long id = createTicket(login("customer@helpdesk.local"));
        jdbc.update("UPDATE ticket SET status='IN_PROGRESS' WHERE id=?", id);
        int version = jdbc.queryForObject("SELECT version FROM ticket WHERE id=?", Integer.class, id);
        when(outbound.deliver(any(), any())).thenAnswer(inv -> {
            // A competing transaction commits while the external channel sends successfully.
            jdbc.update("UPDATE ticket SET version=version+1 WHERE id=?", id);
            return MessageDeliveryStatus.SENT;
        });
        var response = http.postForEntity("/api/v1/tickets/" + id + "/messages",
                new HttpEntity<>(new StaffMessageCreateRequest(MessageVisibility.PUBLIC, "Audit delivered reply",
                        TicketStatus.WAITING_CUSTOMER, null, version), login("admin@helpdesk.local")), String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(jdbc.queryForObject("SELECT delivery_status FROM ticket_message WHERE ticket_id=? AND direction='OUTBOUND'", String.class, id))
                .as("Channel already sent the message: DB must preserve SENT despite status conflict")
                .isEqualTo("SENT");
    }

    @Test
    void customerMustNotSeeOutboundMessageWhoseDeliveryFailed() {
        HttpHeaders owner = login("customer@helpdesk.local");
        long id = createTicket(owner);
        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.FAILED);
        var response = http.postForEntity("/api/v1/tickets/" + id + "/messages",
                new HttpEntity<>(new StaffMessageCreateRequest(MessageVisibility.PUBLIC,
                        "AUDIT_UNDELIVERED_SECRET", null, null, null), login("admin@helpdesk.local")), String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        var history = http.exchange("/api/v1/customer/tickets/" + id + "/messages", HttpMethod.GET,
                new HttpEntity<>(owner), String.class);
        assertThat(history.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(history.getBody()).doesNotContain("AUDIT_UNDELIVERED_SECRET");
    }

    @Test
    void delayedSlaCreationMustNotRunForCancelledTicket() {
        long id = createTicket(login("customer@helpdesk.local"));
        jdbc.update("UPDATE ticket SET status='CANCELLED', cancel_reason='Cancelled before async consumer' WHERE id=?", id);
        sla.initializeTicketSla(id);
        assertThat(jdbc.queryForList("SELECT tracking_status FROM ticket_sla WHERE ticket_id=?", String.class, id))
                .hasSize(2).containsOnly("CANCELLED");
    }

    @Test
    void removedTeamMemberMustLoseAccessUsingExistingToken() {
        HttpHeaders agent = login("agent.an@helpdesk.local");
        long id = createTicket(login("customer@helpdesk.local"));
        jdbc.update("UPDATE ticket SET team_id=1, assigned_agent_id=NULL WHERE id=?", id);
        Long userId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='agent.an@helpdesk.local'", Long.class);
        // Fixture changes membership exactly as the admin endpoint does, without changing token_version.
        jdbc.update("DELETE FROM team_member WHERE team_id=1 AND user_id=?", userId);
        try {
            var response = http.exchange("/api/v1/tickets/" + id, HttpMethod.GET, new HttpEntity<>(agent), String.class);
            assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        } finally {
            jdbc.update("INSERT IGNORE INTO team_member(team_id,user_id) VALUES (1,?)", userId);
        }
    }
}
