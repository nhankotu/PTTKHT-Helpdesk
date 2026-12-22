package com.helpdesk.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.helpdesk.modules.identity.dto.*;
import com.helpdesk.modules.intake.dto.IntakeDtos.*;
import com.helpdesk.modules.knowledge.repository.RagRequestStore;
import com.helpdesk.modules.knowledge.dto.KnowledgeDtos.*;
import com.helpdesk.modules.knowledge.entity.KbAccessScope;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;

class TwoStageRagIntegrationTest extends AbstractMySqlIntegrationTest {
    @Test void supervisorDeletesDocumentWithoutBreakingCitationHistory() {
        var manager = login("supervisor@helpdesk.local");
        var headers = new HttpEntity<>(manager);
        String code = "REMOVE-" + UUID.randomUUID().toString().substring(0, 8);
        var article = http.postForEntity("/api/v1/kb/articles", new HttpEntity<>(new KbArticleCreateRequest(
                code, null, KbAccessScope.PUBLIC, true, "Test article", "Summary", "Test content"), manager),
                KbArticleDetailDto.class).getBody();
        long version = article.versions().get(0).id();
        String url = "/api/v1/kb/articles/" + article.id();
        String search = "/api/v1/kb/articles?scope=PUBLIC&status=PUBLISHED&q=" + code;
        String actions = "/api/v1/kb/versions/" + version;
        http.postForEntity(actions + "/submit", headers, KbVersionDto.class);
        http.postForEntity(actions + "/publish", headers, KbVersionDto.class);
        assertThat(http.exchange(search, HttpMethod.GET, headers, JsonNode.class).getBody().path("totalElements").asInt()).isOne();
        assertThat(http.exchange(url, HttpMethod.DELETE, new HttpEntity<>(agent()), Void.class).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(http.exchange(url, HttpMethod.DELETE, headers, Void.class).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(http.exchange(search, HttpMethod.GET, headers, JsonNode.class).getBody().path("totalElements").asInt()).isZero();
        assertThat(http.exchange(url, HttpMethod.GET, headers, JsonNode.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(jdbc.queryForObject("SELECT is_active FROM kb_chunk WHERE version_id=?", Boolean.class, version)).isFalse();
        assertThat(http.postForEntity(actions + "/publish", headers, Void.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test void runtimeConfigReportsBothStagesWithoutCallingProvidersOrExposingSecrets() {
        var response = http.exchange("/api/v1/ai/rag/config", HttpMethod.GET, new HttpEntity<>(agent()), JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().path("preprocessModel").asText()).isEqualTo("mock:mock-query-v1");
        assertThat(response.getBody().path("answerModel").asText()).isEqualTo("mock:mock-answer-v1");
        assertThat(response.getBody().size()).isEqualTo(2);
        assertThat(http.getForEntity("/api/v1/ai/rag/config", JsonNode.class).getStatusCode().is4xxClientError()).isTrue();
    }
    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate jdbc;
    @Autowired RagRequestStore store;
    @Autowired PlatformTransactionManager transactions;

    private HttpHeaders agent() {
        return login("agent.an@helpdesk.local");
    }
    private HttpHeaders login(String email) {
        var auth = http.postForEntity("/api/v1/auth/login", new LoginRequest(email, "Password123!"), AuthResponse.class);
        assertThat(auth.getStatusCode()).isEqualTo(HttpStatus.OK);
        HttpHeaders headers = new HttpHeaders(); headers.setBearerAuth(auth.getBody().accessToken()); return headers;
    }
    @Autowired com.helpdesk.modules.knowledge.rag.pipeline.AiQuality quality;

    @Test void sharedBudgetReservesAndSettlesBothStagesIndependently() {
        var previous = quality.limits();
        Long actor = jdbc.queryForObject("SELECT id FROM app_user WHERE email='supervisor@helpdesk.local'", Long.class);
        try {
            quality.configureLimits(new com.helpdesk.modules.knowledge.rag.pipeline.AiQuality.Limits(500,600,500L,0L),actor);
            var hold = quality.reserve("model1","budget-test",100);
            assertThat(hold.output()).isEqualTo(336);
            assertThatThrownBy(() -> quality.reserve("model1","budget-test",10)).hasMessage("MONTHLY_TOKEN_LIMIT");
            assertThatThrownBy(() -> quality.reserve("model2","budget-test",10)).hasMessage("MONTHLY_TOKEN_LIMIT");
            quality.settle(hold,50L,30L);
            var after = quality.reserve("model1","budget-test",100);
            assertThat(after.output()).isEqualTo(256);
            quality.settle(after,25L,15L);
        } finally {
            jdbc.update("DELETE FROM model_month_usage WHERE model='budget-test'");
            quality.configureLimits(previous,actor);
        }
    }

    @Test void managerCanMonitorGuardrailsAndSetBothOutputLimits() {
        var admin = login("supervisor@helpdesk.local");
        String base = "/api/v1/admin/ai/";
        assertThat(http.exchange(base+"quality", HttpMethod.GET, new HttpEntity<>(agent()), String.class)
                .getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(http.exchange(base+"guardrail", HttpMethod.GET, new HttpEntity<>(admin), JsonNode.class)
                .getBody().path("minConfidence").asDouble()).isBetween(0.8,1.0);
        assertThat(http.exchange(base+"token-limits", HttpMethod.PUT,
                new HttpEntity<>(Map.of("model1",0,"model2",8001),admin), String.class).getStatusCode().is4xxClientError()).isTrue();
        try {
            var limits = http.exchange(base+"token-limits", HttpMethod.PUT,
                    new HttpEntity<>(Map.of("model1",2000,"model2",3500),admin), JsonNode.class);
            assertThat(limits.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(limits.getBody().path("model2").asInt()).isEqualTo(3500);
            jdbc.update("""
                INSERT INTO rag_metric(audience,decision,latency_ms,citations,stages)
                VALUES ('CUSTOMER','ANSWER',123,1,'{"model1":{"provider":"test","model":"quality-test","inputTokens":42,"outputTokens":7,"latencyMs":123}}')
                """);
            var report = http.exchange(base+"quality", HttpMethod.GET, new HttpEntity<>(admin), JsonNode.class);
            assertThat(report.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(report.getBody().path("modelUsage").toString()).contains("quality-test", "\"inputTokens\":42");
            assertThat(report.getBody().has("chat")).isTrue();
        } finally {
            jdbc.update("UPDATE model_output_limits SET model1=2500,model2=4000 WHERE id=1");
        }
    }

    @Autowired com.helpdesk.modules.routing.service.RoutingService routing;

    @Test void routingUsesOnlyActiveAgentsInSpecialty() {
        var supervisor = login("supervisor@helpdesk.local");
        long supervisorId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='supervisor@helpdesk.local'", Long.class);
        String base = "/api/v1/admin/";
        String code = "TEST_" + UUID.randomUUID().toString().substring(0,8);
        long team = http.postForObject(base+"teams", new HttpEntity<>(Map.of("name","Warranty",
                "code",code,"supervisorId",supervisorId),supervisor),JsonNode.class).path("id").asLong();
        long category = http.postForObject(base+"categories", new HttpEntity<>(Map.of("name","Warranty",
                "code",code),supervisor),JsonNode.class).path("id").asLong();
        var rule = Map.of("teamId",team,"categoryId",category,"confidenceThreshold",0.8,
                "autoAssignEnabled",true,"isActive",true);
        assertThat(http.postForEntity(base+"routing/rules",new HttpEntity<>(rule,supervisor),String.class)
                .getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long ticket = ticket();
        jdbc.update("UPDATE ticket SET team_id=NULL, assigned_agent_id=NULL, category_id=? WHERE id=?",category,ticket);
        routing.classifyAndAutoRoute(ticket);
        assertThat(jdbc.queryForObject("SELECT assigned_agent_id FROM ticket WHERE id=?",Long.class,ticket)).isNull();
        long agentId = jdbc.queryForObject("SELECT id FROM app_user WHERE email='agent.an@helpdesk.local'", Long.class);
        assertThat(http.exchange(base+"teams/"+team+"/members/"+agentId,HttpMethod.PUT,new HttpEntity<>(supervisor),
                String.class).getStatusCode()).isEqualTo(HttpStatus.OK);
        routing.classifyAndAutoRoute(ticket);
        assertThat(jdbc.queryForObject("SELECT assigned_agent_id FROM ticket WHERE id=?",Long.class,ticket)).isEqualTo(agentId);
    }

    @Test void supervisorCreatesOnlyAgentsAndCanReadButNotReply() {
        var supervisor = login("supervisor@helpdesk.local");
        var customer = login("customer@helpdesk.local");
        String users = "/api/v1/admin/users";
        var body = new java.util.HashMap<String,Object>();
        body.put("email", UUID.randomUUID()+"@example.com");
        body.put("fullName","Test Agent");
        body.put("password","Password123!");
        body.put("roles",List.of("AGENT","SUPERVISOR"));
        assertThat(http.postForEntity(users,new HttpEntity<>(body,supervisor),String.class).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        body.put("roles",List.of("AGENT"));
        assertThat(http.postForEntity(users,new HttpEntity<>(body,supervisor),String.class).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
        String uri="/api/v1/tickets/"+ticket()+"/messages";
        assertThat(http.exchange(uri,HttpMethod.GET,new HttpEntity<>(supervisor),String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(http.exchange(uri,HttpMethod.GET,new HttpEntity<>(customer),String.class).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(http.postForEntity(uri,new HttpEntity<>(Map.of("visibility","PUBLIC","body","Test"),supervisor),
                String.class).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    private long ticket() {
        HttpHeaders headers = new HttpHeaders(); headers.set("Idempotency-Key", UUID.randomUUID().toString());
        var response = http.postForEntity("/api/v1/intake/web-requests", new HttpEntity<>(new WebIntakeRequest("Hỗ trợ giao hàng", "Tôi cần hỏi chính sách", null,
                new ContactInfo("Khách test", UUID.randomUUID()+"@example.com", "0912345678"), List.of()), headers), WebIntakeResponse.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        assignToAn(response.getBody().ticketId());
        return response.getBody().ticketId();
    }
    @Test void clarificationIsPersistedWithoutCitationAndReplayDoesNotCallAgain() {
        long ticket = ticket(); HttpHeaders headers = agent(); String key = UUID.randomUUID().toString(); headers.set("Idempotency-Key", key);
        String uri = "/api/v1/tickets/" + ticket + "/ai/suggestions";
        var body = Map.of("customQuery", "Shop tính ship bao nhiêu vậy?", "topK", 10);
        var first = http.postForEntity(uri, new HttpEntity<>(body, headers), JsonNode.class);
        assertThat(first.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(first.getBody().path("outcome").asText()).isEqualTo("CLARIFICATION_REQUIRED");
        assertThat(first.getBody().path("citations").size()).isZero();
        assertThat(first.getBody().path("answerText").asText()).contains("Giá trị đơn hàng", "thành viên");
        var replay = http.postForEntity(uri, new HttpEntity<>(body, headers), JsonNode.class);
        assertThat(replay.getBody().path("id")).isEqualTo(first.getBody().path("id"));
        assertThat(jdbc.queryForObject("SELECT stage2_claimed FROM rag_request WHERE request_key=?", Boolean.class, key)).isFalse();
        String audit = jdbc.queryForObject("SELECT stage_metadata FROM rag_request WHERE request_key=?", String.class, key);
        assertThat(audit).contains("queryPlan", "sources", "sha256", "model1", "mock-query-v1").doesNotContain("test-key");
        var changed = http.postForEntity(uri, new HttpEntity<>(Map.of("customQuery", "Câu hỏi khác"), headers), JsonNode.class);
        assertThat(changed.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }
    @Test void claimIsAtomicAndSurvivesCallerRollback() throws Exception {
        String key = UUID.randomUUID().toString(), hash = "a".repeat(64);
        assertThat(store.begin(9999, key, hash).fresh()).isTrue();
        assertThatThrownBy(() -> new TransactionTemplate(transactions).execute(status -> {
            assertThat(store.claim(9999, key, 1)).isTrue(); throw new IllegalStateException("rollback");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(store.claim(9999, key, 1)).isFalse();
        var executor = Executors.newFixedThreadPool(2);
        try {
            var a = executor.submit(() -> store.claim(9999, key, 2));
            var b = executor.submit(() -> store.claim(9999, key, 2));
            assertThat(List.of(a.get(10, TimeUnit.SECONDS), b.get(10, TimeUnit.SECONDS))).containsExactlyInAnyOrder(true, false);
        } finally { executor.shutdownNow(); }
        assertThat(store.begin(9999, key, hash).fresh()).isFalse();
    }
    @Test void agentOutsideTicketScopeCannotReadHistoryOrInvokeModels() {
        long ticket = ticket();
        String teamCode = "RAG_" + UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO support_team(code,name,supervisor_id) SELECT ?,?,id FROM app_user WHERE email='supervisor@helpdesk.local'", teamCode, "Other " + teamCode);
        Long otherTeam = jdbc.queryForObject("SELECT id FROM support_team WHERE code=?", Long.class, teamCode);
        jdbc.update("UPDATE ticket SET assigned_agent_id=NULL, team_id=? WHERE id=?", otherTeam, ticket);
        HttpHeaders headers = agent();
        headers.set("Idempotency-Key", UUID.randomUUID().toString());
        var result = http.postForEntity("/api/v1/tickets/" + ticket + "/ai/suggestions", new HttpEntity<>(Map.of("customQuery", "Chính sách"), headers), JsonNode.class);
        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        var history = http.exchange("/api/v1/tickets/" + ticket + "/ai/suggestions", HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
        assertThat(history.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
    @Test void customerChatUsesOnlyCurrentlyAutoApprovedEvidence() {
        var admin = login("supervisor@helpdesk.local");
        String code = "KB-CHAT-" + UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        var article = http.postForEntity("/api/v1/kb/articles", new HttpEntity<>(new KbArticleCreateRequest(
                code, null, KbAccessScope.PUBLIC, true,
                "Chatregression đóng gói", "Quy tắc hộp", "Chatregression: luôn giữ hộp khi gửi lại sản phẩm."), admin), KbArticleDetailDto.class);
        long version = article.getBody().versions().get(0).id();
        http.postForEntity("/api/v1/kb/versions/"+version+"/submit",new HttpEntity<>(admin),KbVersionDto.class);
        http.postForEntity("/api/v1/kb/versions/"+version+"/publish",new HttpEntity<>(admin),KbVersionDto.class);
        String url = "/api/v1/guest/chat";
        var headers = new HttpHeaders();
        headers.add(HttpHeaders.COOKIE,http.getForEntity(url,String.class).getHeaders().getFirst(HttpHeaders.SET_COOKIE).split(";")[0]);
        var body = new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),"question","Chatregression đóng gói giữ hộp"),headers);
        var turn = http.postForObject(url,body,JsonNode.class).path("turns").path(0);
        assertThat(turn.path("citations").asText()).contains(code);
        assertThat(turn.path("answer").asText()).contains("giữ hộp");
        jdbc.update("UPDATE kb_article SET allow_auto_reply=false WHERE article_code=?",code);
        var next = new HttpEntity<>(Map.of("requestId",UUID.randomUUID(),"question","Chatregression đóng gói giữ hộp",
                "lastId",turn.path("id").asLong()),headers);
        var denied = http.postForObject(url,next,JsonNode.class).path("turns").path(1);
        assertThat(denied.path("outcome").asText()).isEqualTo("HANDOFF");
        assertThat(denied.path("answer").asText()).doesNotContain("giữ hộp");
    }

    @Test void cachedDraftCannotSurviveChangedChunkContent() {
        long ticket = ticket(); HttpHeaders admin = login("supervisor@helpdesk.local");
        var created = http.postForEntity("/api/v1/kb/articles", new HttpEntity<>(new KbArticleCreateRequest(
                "KB-AD-" + UUID.randomUUID().toString().substring(0,8), null, KbAccessScope.PUBLIC, false,
                "Adapterregression đóng gói", "Quy tắc hộp", "Adapterregression: luôn giữ hộp khi gửi lại sản phẩm."), admin), KbArticleDetailDto.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long version = created.getBody().versions().get(0).id();
        http.postForEntity("/api/v1/kb/versions/"+version+"/submit", new HttpEntity<>(admin), KbVersionDto.class);
        http.postForEntity("/api/v1/kb/versions/"+version+"/publish", new HttpEntity<>(admin), KbVersionDto.class);
        HttpHeaders headers = agent(); headers.set("Idempotency-Key", UUID.randomUUID().toString());
        String uri = "/api/v1/tickets/"+ticket+"/ai/suggestions";
        var body = new HttpEntity<>(Map.of("customQuery", "Adapterregression đóng gói giữ hộp", "topK", 5), headers);
        var response = http.postForEntity(uri, body, JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody().path("outcome").asText()).isEqualTo("SUGGESTED");
        long chunk = response.getBody().path("citations").get(0).path("kbChunkId").asLong();
        jdbc.update("UPDATE kb_chunk SET content=CONCAT(content,' updated') WHERE id=?", chunk);
        assertThat(http.postForEntity(uri, body, JsonNode.class).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        var history = http.exchange(uri, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
        JsonNode entry = history.getBody().get(0);
        assertThat(entry.path("answerText").isNull()).isTrue(); assertThat(entry.path("citations").size()).isZero();
        var feedback = http.postForEntity("/api/v1/ai/runs/"+response.getBody().path("id").asLong()+"/feedback", new HttpEntity<>(Map.of("decision","ACCEPTED_AS_IS"), headers), JsonNode.class);
        assertThat(feedback.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }
    @Test void openApiIncludesClarificationAndIdempotencyHeader() throws Exception {
        var response = http.getForEntity("/v3/api-docs", JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().toString()).contains("CLARIFICATION_REQUIRED", "Idempotency-Key");
        if (Boolean.getBoolean("helpdesk.openapi.write")) {
            var root = (com.fasterxml.jackson.databind.node.ObjectNode) response.getBody();
            root.set("servers", new com.fasterxml.jackson.databind.ObjectMapper().valueToTree(List.of(Map.of("url", "http://localhost:8080", "description", "Local development"))));
            java.nio.file.Files.writeString(java.nio.file.Path.of("docs/openapi.json"), new com.fasterxml.jackson.databind.ObjectMapper().writerWithDefaultPrettyPrinter().writeValueAsString(root)+"\n", java.nio.charset.StandardCharsets.UTF_8);
        }
    }
    @Test void keylessRequestsAreRejectedBeforeAnyStage() {
        long ticket = ticket();
        var result = http.postForEntity("/api/v1/tickets/"+ticket+"/ai/suggestions",new HttpEntity<>(Map.of("customQuery","Chính sách"),agent()),JsonNode.class);
        assertThat(result.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
    @Test void excessiveHistoryReturnsPersistedFallbackInsteadOfTextColumnOverflow() {
        long ticket = ticket();
        for (int i=0;i<2;i++) jdbc.update("INSERT INTO ticket_message(conversation_id,ticket_id,sender_type,direction,visibility,body) SELECT conversation_id,id,'CUSTOMER','INBOUND','PUBLIC',? FROM ticket WHERE id=?", "a".repeat(40000), ticket);
        HttpHeaders headers=agent(); headers.set("Idempotency-Key",UUID.randomUUID().toString());
        var response=http.postForEntity("/api/v1/tickets/"+ticket+"/ai/suggestions",new HttpEntity<>(Map.of(),headers),JsonNode.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getBody().path("fallbackReason").asText()).isEqualTo("INPUT_LIMIT_EXCEEDED");
    }
}
