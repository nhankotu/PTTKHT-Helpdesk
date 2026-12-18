package com.helpdesk.integration;

import com.helpdesk.common.dto.PageResponse;
import com.helpdesk.modules.identity.dto.AuthResponse;
import com.helpdesk.modules.identity.dto.LoginRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeRequest;
import com.helpdesk.modules.intake.dto.IntakeDtos.WebIntakeResponse;
import com.helpdesk.modules.sla.dto.SlaDtos.SlaEventDto;
import com.helpdesk.modules.sla.entity.SlaEvent;
import com.helpdesk.modules.sla.entity.SlaEventType;
import com.helpdesk.modules.sla.entity.SlaMetric;
import com.helpdesk.modules.sla.entity.TicketSla;
import com.helpdesk.modules.sla.repository.SlaEventRepository;
import com.helpdesk.modules.sla.repository.TicketSlaRepository;
import com.helpdesk.modules.sla.service.SlaService;
import com.helpdesk.modules.ticket.adapter.OutboundChannelAdapter;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateRequest;
import com.helpdesk.modules.ticket.dto.StaffTicketDtos.StaffMessageCreateResponse;
import com.helpdesk.modules.ticket.entity.MessageDeliveryStatus;
import com.helpdesk.modules.ticket.entity.MessageVisibility;
import com.helpdesk.modules.ticket.entity.TicketStatus;
import com.helpdesk.modules.ticket.service.AttachmentService.AttachmentDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

class BusinessAuditMySqlIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired private TestRestTemplate http;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private SlaService slaService;
    @Autowired private TicketSlaRepository ticketSlaRepository;
    @Autowired private SlaEventRepository slaEventRepository;

    @MockitoBean
    private OutboundChannelAdapter outbound;

    @BeforeEach
    void resetOutboundMock() {
        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.SENT);
    }

    @Test
    void aud02TeamMembershipAddAndRemoveTakeEffectImmediatelyViaHttpEndpoint() {
        HttpHeaders supervisor = login("supervisor@helpdesk.local");
        HttpHeaders customer = login("customer@helpdesk.local");

        long generalTeamId = jdbc.queryForObject("SELECT id FROM support_team WHERE code='SUPPORT_GENERAL'", Long.class);
        long agentId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='agent.an@helpdesk.local'", Long.class);
        long supervisorId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='supervisor@helpdesk.local'", Long.class);

        String tempTeamCode = "AUD02_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        jdbc.update("INSERT INTO support_team(code, name, supervisor_id, is_active) VALUES (?, ?, ?, TRUE)",
                tempTeamCode, "Audit Team " + tempTeamCode, supervisorId);
        long tempTeamId = jdbc.queryForObject("SELECT id FROM support_team WHERE code=?", Long.class, tempTeamCode);

        // Add agent to tempTeam BEFORE login so the issued JWT carries tempTeamId in its teamIds claim
        ResponseEntity<String> initialAdd = http.exchange(
                "/api/v1/admin/teams/" + tempTeamId + "/members/" + agentId,
                HttpMethod.PUT, new HttpEntity<>(supervisor), String.class);
        assertThat(initialAdd.getStatusCode()).isEqualTo(HttpStatus.OK);

        HttpHeaders agent = login("agent.an@helpdesk.local");

        long tempTeamTicketId = createTicket(customer);
        jdbc.update("UPDATE ticket SET team_id=?, assigned_agent_id=? WHERE id=?", tempTeamId, agentId, tempTeamTicketId);

        long assignedTicketId = createTicket(customer);
        jdbc.update("UPDATE ticket SET team_id=?, assigned_agent_id=? WHERE id=?", generalTeamId, agentId, assignedTicketId);

        try {
            assertThat(http.exchange("/api/v1/tickets/" + tempTeamTicketId, HttpMethod.GET, new HttpEntity<>(agent), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.OK);

            jdbc.update("UPDATE ticket SET assigned_agent_id=NULL WHERE id=?", tempTeamTicketId);
            ResponseEntity<String> removed = http.exchange(
                    "/api/v1/admin/teams/" + tempTeamId + "/members/" + agentId,
                    HttpMethod.DELETE, new HttpEntity<>(supervisor), String.class);
            assertThat(removed.getStatusCode()).isEqualTo(HttpStatus.OK);

            // Unassigned team ticket is immediately denied with existing JWT
            assertThat(http.exchange("/api/v1/tickets/" + tempTeamTicketId, HttpMethod.GET, new HttpEntity<>(agent), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

            // Directly assigned ticket remains accessible
            assertThat(http.exchange("/api/v1/tickets/" + assignedTicketId, HttpMethod.GET, new HttpEntity<>(agent), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.OK);

            // Re-adding member restores access immediately without re-login
            ResponseEntity<String> added = http.exchange(
                    "/api/v1/admin/teams/" + tempTeamId + "/members/" + agentId,
                    HttpMethod.PUT, new HttpEntity<>(supervisor), String.class);
            assertThat(added.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(http.exchange("/api/v1/tickets/" + tempTeamTicketId, HttpMethod.GET, new HttpEntity<>(agent), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            jdbc.update("UPDATE ticket SET assigned_agent_id=? WHERE id=?", agentId, tempTeamTicketId);

            assertThat(http.exchange("/api/v1/tickets/" + tempTeamTicketId, HttpMethod.GET, new HttpEntity<>(agent), String.class)
                    .getStatusCode()).isEqualTo(HttpStatus.OK);
        } finally {
            jdbc.update("UPDATE ticket SET team_id=? WHERE id=?", generalTeamId, tempTeamTicketId);
            jdbc.update("DELETE FROM team_member WHERE team_id=?", tempTeamId);
            jdbc.update("DELETE FROM support_team WHERE id=?", tempTeamId);
        }
    }

    @Test
    void aud03ConflictResponseIncludesDeliveryMetadataAndCompletesFirstResponseSla() {
        long ticketId = createTicket(login("customer@helpdesk.local"));
        assignToAn(ticketId);
        slaService.initializeTicketSla(ticketId);
        jdbc.update("UPDATE ticket SET status='IN_PROGRESS' WHERE id=?", ticketId);
        int version = jdbc.queryForObject("SELECT version FROM ticket WHERE id=?", Integer.class, ticketId);

        when(outbound.deliver(any(), any())).thenAnswer(inv -> {
            jdbc.update("UPDATE ticket SET version=version+1 WHERE id=?", ticketId);
            return MessageDeliveryStatus.SENT;
        });

        ResponseEntity<String> response = http.postForEntity(
                "/api/v1/tickets/" + ticketId + "/messages",
                new HttpEntity<>(new StaffMessageCreateRequest(
                        MessageVisibility.PUBLIC, "Delivered before status conflict",
                        TicketStatus.WAITING_CUSTOMER, null, version), login("agent.an@helpdesk.local")),
                String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).contains("\"messageDelivered\":true");
        assertThat(response.getBody()).contains("\"deliveryStatus\":\"SENT\"");
        assertThat(response.getBody()).contains("\"currentVersion\":" + (version + 1));

        assertThat(jdbc.queryForObject(
                "SELECT delivery_status FROM ticket_message WHERE ticket_id=? AND direction='OUTBOUND'",
                String.class, ticketId)).isEqualTo("SENT");
        assertThat(jdbc.queryForObject("SELECT status FROM ticket WHERE id=?", String.class, ticketId))
                .isEqualTo("IN_PROGRESS");
        assertThat(jdbc.queryForObject(
                "SELECT tracking_status FROM ticket_sla WHERE ticket_id=? AND metric='FIRST_RESPONSE'",
                String.class, ticketId)).isEqualTo("COMPLETED");
    }

    @Test
    void aud07CustomerCannotSeePendingOrFailedOutboundOrDownloadTheirAttachmentsUntilRetried() {
        HttpHeaders customer = login("customer@helpdesk.local");
        HttpHeaders agent = login("agent.an@helpdesk.local");
        long ticketId = createTicket(customer);
        assignToAn(ticketId);

        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.FAILED);
        ResponseEntity<StaffMessageCreateResponse> failedMsg = http.postForEntity(
                "/api/v1/tickets/" + ticketId + "/messages",
                new HttpEntity<>(new StaffMessageCreateRequest(
                        MessageVisibility.PUBLIC, "FAILED_OUTBOUND_SECRET", null, null, null), agent),
                StaffMessageCreateResponse.class);
        assertThat(failedMsg.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long msgId = failedMsg.getBody().message().id();

        // Upload attachment onto failed message as agent
        HttpHeaders multipart = new HttpHeaders();
        multipart.putAll(agent);
        multipart.setContentType(MediaType.MULTIPART_FORM_DATA);
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("messageId", String.valueOf(msgId));
        form.add("file", new ByteArrayResource("secret-doc".getBytes(StandardCharsets.UTF_8)) {
            @Override
            public String getFilename() {
                return "failed-reply.txt";
            }
        });
        ResponseEntity<AttachmentDto> uploaded = http.postForEntity("/api/v1/attachments", new HttpEntity<>(form, multipart), AttachmentDto.class);
        assertThat(uploaded.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long attachmentId = uploaded.getBody().id();

        // Customer sees neither the failed message nor can download its attachment
        ResponseEntity<String> historyFailed = http.exchange(
                "/api/v1/customer/tickets/" + ticketId + "/messages", HttpMethod.GET, new HttpEntity<>(customer), String.class);
        assertThat(historyFailed.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(historyFailed.getBody()).doesNotContain("FAILED_OUTBOUND_SECRET");

        assertThat(http.exchange(
                "/api/v1/attachments/" + attachmentId + "/download", HttpMethod.GET, new HttpEntity<>(customer), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        // Retry succeeds -> message and attachment become visible/accessible to customer
        when(outbound.deliver(any(), any())).thenReturn(MessageDeliveryStatus.SENT);
        ResponseEntity<String> retried = http.postForEntity(
                "/api/v1/tickets/" + ticketId + "/messages/" + msgId + "/retry",
                new HttpEntity<>(agent), String.class);
        assertThat(retried.getStatusCode()).isEqualTo(HttpStatus.OK);

        ResponseEntity<String> historySent = http.exchange(
                "/api/v1/customer/tickets/" + ticketId + "/messages", HttpMethod.GET, new HttpEntity<>(customer), String.class);
        assertThat(historySent.getBody()).contains("FAILED_OUTBOUND_SECRET");

        assertThat(http.exchange(
                "/api/v1/attachments/" + attachmentId + "/download", HttpMethod.GET, new HttpEntity<>(customer), byte[].class)
                .getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void aud08EscalationsPaginationFiltersByTeamBeforePagingAndCount() {
        HttpHeaders admin = login("admin@helpdesk.local");
        HttpHeaders supervisor = login("supervisor@helpdesk.local");
        HttpHeaders customer = login("customer@helpdesk.local");

        long generalTeamId = jdbc.queryForObject("SELECT id FROM support_team WHERE code='SUPPORT_GENERAL'", Long.class);
        long adminId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='admin@helpdesk.local'", Long.class);

        String otherTeamCode = "OTHER_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        jdbc.update("INSERT INTO support_team(code, name, supervisor_id, is_active) VALUES (?, ?, ?, TRUE)",
                otherTeamCode, "Other Team " + otherTeamCode, adminId);
        long otherTeamId = jdbc.queryForObject("SELECT id FROM support_team WHERE code=?", Long.class, otherTeamCode);

        long myTicketId = createTicket(customer);
        slaService.initializeTicketSla(myTicketId);
        jdbc.update("UPDATE ticket SET team_id=?, assigned_agent_id=NULL WHERE id=?", generalTeamId, myTicketId);

        long otherTicketId = createTicket(customer);
        slaService.initializeTicketSla(otherTicketId);
        jdbc.update("UPDATE ticket SET team_id=?, assigned_agent_id=NULL WHERE id=?", otherTeamId, otherTicketId);

        TicketSla mySla = ticketSlaRepository.findByTicketIdAndMetric(myTicketId, SlaMetric.FIRST_RESPONSE).orElseThrow();
        TicketSla otherSla = ticketSlaRepository.findByTicketIdAndMetric(otherTicketId, SlaMetric.FIRST_RESPONSE).orElseThrow();

        Instant base = Instant.now().plusSeconds(60);
        SlaEvent myEvent = slaEventRepository.save(new SlaEvent(mySla.getId(), SlaEventType.BREACH, base));
        // Other team's event is strictly newer so it would occupy page=0,size=1 if pagination happened before scoping
        SlaEvent otherEvent = slaEventRepository.save(new SlaEvent(otherSla.getId(), SlaEventType.BREACH, base.plusSeconds(10)));

        try {
            ResponseEntity<PageResponse<SlaEventDto>> supPage = http.exchange(
                    "/api/v1/sla/escalations?eventType=BREACH&page=0&size=1",
                    HttpMethod.GET,
                    new HttpEntity<>(supervisor),
                    new ParameterizedTypeReference<>() {
                    });

            assertThat(supPage.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(supPage.getBody()).isNotNull();
            assertThat(supPage.getBody().items()).hasSize(1);
            assertThat(supPage.getBody().items().get(0).ticketId()).isEqualTo(myTicketId);
            assertThat(supPage.getBody().totalElements()).isEqualTo(1L);
            assertThat(supPage.getBody().totalPages()).isEqualTo(1);

            ResponseEntity<PageResponse<SlaEventDto>> adminPage = http.exchange(
                    "/api/v1/sla/escalations?eventType=BREACH&page=0&size=1",
                    HttpMethod.GET,
                    new HttpEntity<>(admin),
                    new ParameterizedTypeReference<>() {
                    });
            assertThat(adminPage.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        } finally {
            jdbc.update("DELETE FROM sla_event WHERE id IN (?, ?)", myEvent.getId(), otherEvent.getId());
            jdbc.update("UPDATE ticket SET team_id=? WHERE id=?", generalTeamId, otherTicketId);
            jdbc.update("DELETE FROM support_team WHERE id=?", otherTeamId);
        }
    }

    private HttpHeaders login(String email) {
        ResponseEntity<AuthResponse> response = http.postForEntity(
                "/api/v1/auth/login", new LoginRequest(email, "Password123!"), AuthResponse.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(response.getBody().accessToken());
        return headers;
    }

    private long createTicket(HttpHeaders owner) {
        HttpHeaders headers = new HttpHeaders();
        headers.putAll(owner);
        headers.set("Idempotency-Key", "reg-" + UUID.randomUUID());
        ResponseEntity<WebIntakeResponse> response = http.postForEntity(
                "/api/v1/intake/web-requests",
                new HttpEntity<>(new WebIntakeRequest("Regression subject", "Regression body", null, null, List.of()), headers),
                WebIntakeResponse.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        return response.getBody().ticketId();
    }
}
