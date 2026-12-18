package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.Map;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;

@Service
public class AiQuality {
    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final Clock clock;

    public AiQuality(JdbcTemplate db, ObjectMapper json, Clock clock) {
        this.db = db;
        this.json = json;
        this.clock = clock;
    }

    public BigDecimal threshold() {
        return db.queryForObject("SELECT min_confidence FROM ai_guardrail WHERE id=1", BigDecimal.class);
    }

    public void configure(BigDecimal threshold, long actor) {
        db.update("UPDATE ai_guardrail SET min_confidence=?, updated_by=?, updated_at=NOW(6) WHERE id=1",
                threshold, actor);
    }

    // Only stage counters and controlled decision codes. Never persist prompts or generated text here.
    void record(boolean customer, Draft draft, String gateReason, int latency, Map<String, Usage> stages) {
        try {
            db.update("""
                    INSERT INTO rag_metric(audience, decision, reason_code, latency_ms, citations, stages)
                    VALUES (?,?,?,?,?,?)
                    """, customer ? "CUSTOMER" : "AGENT", draft.decision().name(),
                    gateReason == null ? draft.reason() : gateReason, latency, draft.citations().size(),
                    json.writeValueAsString(stages));
        } catch (DataAccessException | JsonProcessingException ex) {
            LoggerFactory.getLogger(AiQuality.class).warn("Unable to persist RAG counters ({})", ex.getClass().getSimpleName());
        }
    }

    public Map<String, Object> report(int days) {
        long since = clock.millis() - days * 86400000L;
        var chats = db.queryForMap("""
                SELECT COUNT(*) conversations, COUNT(score) ratings, AVG(score) averageStars,
                       COUNT(CASE WHEN score <= 2 THEN 1 END) lowRatings,
                       COUNT(CASE WHEN handoff = 1 THEN 1 END) handoffs,
                       COUNT(CASE WHEN transferred = 1 THEN 1 END) ticketsCreated,
                       COUNT(CASE WHEN ended = 1 THEN 1 END) explicitlyEnded
                FROM (SELECT conversation_id, MAX(ai_rating) score, MAX(outcome='HANDOFF') handoff,
                             MAX(ticket_id IS NOT NULL) transferred, MAX(ended_ms IS NOT NULL) ended
                      FROM store_chat_turn WHERE sent_ms >= ? GROUP BY conversation_id) c
                """, since);
        var outcomes = db.queryForList("""
                SELECT audience, decision, reason_code AS reason, COUNT(*) runs,
                       ROUND(AVG(latency_ms)) averageMs, SUM(citations > 0) withCitations
                FROM rag_metric WHERE created_at >= DATE_SUB(NOW(6), INTERVAL ? DAY)
                GROUP BY audience, decision, reason_code ORDER BY runs DESC
                """, days);
        var usage = db.queryForList("""
                SELECT audience, stage, provider, model, COUNT(*) calls,
                       SUM(inputTokens) inputTokens, SUM(outputTokens) outputTokens,
                       SUM(inputTokens IS NULL OR outputTokens IS NULL) missingUsage,
                       ROUND(AVG(latencyMs)) averageMs
                FROM rag_metric r JOIN (SELECT 'model1' stage UNION ALL SELECT 'model2') s ON TRUE
                JOIN JSON_TABLE(JSON_EXTRACT(r.stages, CONCAT('$.',s.stage)), '$' COLUMNS (
                    provider VARCHAR(80) PATH '$.provider', model VARCHAR(100) PATH '$.model',
                    inputTokens BIGINT PATH '$.inputTokens', outputTokens BIGINT PATH '$.outputTokens',
                    latencyMs BIGINT PATH '$.latencyMs')) u ON TRUE
                WHERE r.created_at >= DATE_SUB(NOW(6), INTERVAL ? DAY) AND provider IS NOT NULL
                GROUP BY audience, stage, provider, model ORDER BY calls DESC
                """, days);
        var feedback = db.queryForMap("""
                SELECT COUNT(*) total, COUNT(CASE WHEN decision='ACCEPTED_AS_IS' THEN 1 END) accepted,
                       COUNT(CASE WHEN decision='EDITED_AND_SENT' THEN 1 END) edited,
                       COUNT(CASE WHEN decision='REJECTED' THEN 1 END) rejected,
                       COUNT(CASE WHEN decision='ESCALATED' THEN 1 END) escalated
                FROM ai_suggestion_feedback WHERE created_at >= DATE_SUB(NOW(6), INTERVAL ? DAY)
                """, days);
        return Map.of("days", days, "chat", chats, "ragOutcomes", outcomes, "modelUsage", usage,
                "agentFeedback", feedback);
    }
}
