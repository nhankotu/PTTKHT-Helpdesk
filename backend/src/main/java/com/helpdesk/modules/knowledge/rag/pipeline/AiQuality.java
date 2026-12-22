package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.YearMonth;
import java.time.ZoneId;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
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

    public record Limits(@Min(16) @Max(8000) int model1,
                         @Min(16) @Max(8000) int model2,
                         @Min(0) @Max(1000000000000L) Long monthly1,
                         @Min(0) @Max(1000000000000L) Long monthly2) {}

    public Limits limits() {
        return db.queryForObject("SELECT model1,model2,monthly1,monthly2 FROM model_output_limits WHERE id=1",
                (r,i) -> new Limits(r.getInt(1), r.getInt(2), r.getObject(3,Long.class), r.getObject(4,Long.class)));
    }

    public void configureLimits(Limits limits, long actor) {
        db.update("UPDATE model_output_limits SET model1=?, model2=?, monthly1=?, monthly2=?, updated_by=?, updated_at=UTC_TIMESTAMP(6) WHERE id=1",
                limits.model1(), limits.model2(), limits.monthly1(), limits.monthly2(), actor);
    }

    public record Reservation(String period, String stage, String model, int reserved, int output) {}

    private String currentPeriod() {
        return YearMonth.now(clock.withZone(ZoneId.of("Asia/Ho_Chi_Minh"))).toString();
    }

    // Serialize only the short reservation, never the external provider call.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Reservation reserve(String stage, String model, int inputBytes) {
        db.queryForObject("SELECT id FROM model_output_limits WHERE id=1 FOR UPDATE", Integer.class);
        var settings = limits();
        String period = currentPeriod();
        boolean first = "model1".equals(stage);
        Long cap = first ? settings.monthly1() : settings.monthly2();
        int output = first ? settings.model1() : settings.model2();
        // Conservative allowance for UTF-8 model input and message framing before provider accounting.
        int estimate = inputBytes + 64;
        if (cap != null) {
            long used = db.queryForObject("""
                    SELECT COALESCE(SUM(input_tokens+output_tokens+pending_tokens),0)
                    FROM model_month_usage WHERE period=? AND stage=?
                    """, Long.class, period, stage);
            if (cap-used < estimate+16L) throw new GateFailure("MONTHLY_TOKEN_LIMIT");
            output = (int) Math.min(output, cap-used-estimate);
        }
        int reserved = estimate + output;
        db.update("""
                INSERT INTO model_month_usage(period,stage,model,pending_tokens) VALUES (?,?,?,?)
                ON DUPLICATE KEY UPDATE pending_tokens=pending_tokens+?
                """, period, stage, model, reserved, reserved);
        return new Reservation(period, stage, model, reserved, output);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void settle(Reservation hold, Long input, Long output) {
        db.update("""
                UPDATE model_month_usage SET pending_tokens=pending_tokens-?,
                    input_tokens=input_tokens+?, output_tokens=output_tokens+?, missing_count=missing_count+?
                WHERE period=? AND stage=? AND model=?
                """, hold.reserved(), input == null ? 0 : input, output == null ? 0 : output,
                input == null || output == null ? 1 : 0, hold.period(), hold.stage(), hold.model());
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
        String period = currentPeriod();
        var monthly = db.queryForList("""
                SELECT stage,model,input_tokens AS inputTokens,output_tokens AS outputTokens,
                       pending_tokens AS pendingTokens,missing_count AS missing
                FROM model_month_usage WHERE period=?
                """, period);
        return Map.of("period",period,"monthly",monthly,"days", days, "chat", chats, "ragOutcomes", outcomes, "modelUsage", usage,
                "agentFeedback", feedback);
    }
}
