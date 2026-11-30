package com.helpdesk.evaluation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.helpdesk.common.ai.structured.StructuredModelAdapter.Reply;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import com.helpdesk.modules.knowledge.rag.pipeline.RagGuards;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;

class PreprocessOnlyExperimentTest {
    private final ObjectMapper json = new ObjectMapper();
    private ObjectNode record() {
        var r = json.createObjectNode();
        r.put("id", "CPS-QA-004"); r.put("ticket_id", 171); r.put("actor_id", 1);
        r.put("question", "Laptop có được đổi trả không?");
        r.set("sources", json.valueToTree(List.of(new Source("question", r.path("question").asText()))));
        r.put("input_hash", RagGuards.hash("171\n4\n" + r.path("question").asText() + "\n" +
                List.of(new Source("question", r.path("question").asText()))));
        r.put("reference_answer", "MUST NOT REACH MODEL");
        return r;
    }
    private ObjectNode plan() throws Exception {
        return (ObjectNode) json.readTree("""
          {"decision":"READY","normalizedQuestion":"Laptop có được đổi trả không?",
          "intents":[{"id":"i1","code":"OTHER_POLICY","query":"chính sách đổi trả laptop","factRefs":[]}],
          "facts":[],"missingFields":[],"ambiguities":[],"confidence":0.9}
          """);
    }
    @Test void invokesOnlyStage1OnceAndExcludesEvaluationMetadata() throws Exception {
        var calls = new AtomicInteger(); var p = plan();
        var result = PreprocessOnlyExperiment.evaluate(record(), "user prompt", (system, payload) -> {
            calls.incrementAndGet(); assertEquals("user prompt", system);
            assertEquals(2, payload.size()); assertTrue(payload.has("question")); assertTrue(payload.has("sources"));
            assertFalse(payload.toString().contains("MUST NOT REACH MODEL"));
            return new Reply(p, 100L, 50L);
        });
        assertEquals(1, calls.get()); assertTrue(result.path("guard_accepted").asBoolean());
        assertFalse(result.path("stage2_executed").asBoolean());
        assertEquals(p, result.path("plan"));
    }
    @Test void changedInputStopsBeforeNetwork() {
        var r = record(); r.put("question", "changed");
        assertThrows(IllegalArgumentException.class, () -> PreprocessOnlyExperiment.evaluate(r, "prompt", (s, p) -> {
            fail("No provider request allowed"); return null;
        }));
    }
    @Test void preservesRawReadyPlanWithIndependentAmbiguity() throws Exception {
        var p = plan(); p.withArray("ambiguities").add("Cần làm rõ ý độc lập khác");
        var result = PreprocessOnlyExperiment.evaluate(record(), "prompt", (s, data) -> new Reply(p, 100L, 50L));
        assertTrue(result.path("guard_accepted").asBoolean());
        assertEquals("READY", result.path("plan").path("decision").asText());
    }
    @Test void diagnosesIncorrectSubstringWithoutRepairingIt() throws Exception {
        var p = plan(); p.withArray("facts").addObject().put("id", "f1").put("field", "purchaseChannel")
                .put("value", "online").put("sourceId", "question").put("start", 0).put("end", 6);
        var result = PreprocessOnlyExperiment.evaluate(record(), "prompt", (s, data) -> new Reply(p, 100L, 50L));
        assertFalse(result.path("guard_accepted").asBoolean());
        assertFalse(result.path("fact_spans").get(0).path("exact_match").asBoolean());
        assertEquals("Laptop", result.path("fact_spans").get(0).path("actual_span").asText());
    }
}
