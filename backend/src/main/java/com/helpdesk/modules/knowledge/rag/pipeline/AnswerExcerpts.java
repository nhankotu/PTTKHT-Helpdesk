package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.*;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;

/** Request-local identifiers for verbatim passages in the retrieved, published versions. */
final class AnswerExcerpts {
    record Passage(String excerptId, String text) {}
    record Section(long chunkId, String heading, List<Passage> passages) {}
    private final List<Section> sections = new ArrayList<>();
    private final Map<String, Support> supports = new HashMap<>();

    AnswerExcerpts(List<Evidence> evidence) {
        for (Evidence source : evidence) {
            List<Passage> passages = new ArrayList<>();
            for (String line : source.content().lines().toList()) {
                if (line.startsWith("#") || line.startsWith("Nguồn:") || line.matches("[| :\\-]+")) continue;
                for (String fragment : line.split("!?\\[|\\]\\([^)]*\\)|https?://\\S+")) {
                    String quote = fragment.strip();
                    if (quote.length() < 16 || quote.length() > 4000 || RagGuards.hasMarkup(quote)) continue;
                    String id = source.chunkId() + "." + (passages.size() + 1);
                    passages.add(new Passage(id, quote));
                    supports.put(id, new Support(source.chunkId(), source.versionId(), quote));
                }
            }
            sections.add(new Section(source.chunkId(), source.heading(), List.copyOf(passages)));
        }
    }

    List<Section> sections() { return List.copyOf(sections); }

    JsonNode resolve(ObjectMapper mapper, JsonNode response) {
        if (!"ANSWER".equals(response.path("decision").asText())) return response;
        JsonNode parts = response.path("answerParts");
        if (!parts.isArray() || parts.isEmpty() || parts.size() > 8) throw new GateFailure("RAG_OUTPUT_INVALID");
        ObjectNode result = response.deepCopy();
        var expanded = result.putArray("answerParts");
        for (JsonNode part : parts) {
            if (!part.isObject() || part.size() != 2 || !part.path("intentId").isTextual() || !part.path("excerptId").isTextual())
                throw new GateFailure("RAG_OUTPUT_INVALID");
            Support support = supports.get(part.get("excerptId").textValue());
            if (support == null) throw new GateFailure("CITATION_INVALID");
            var node = expanded.addObject();
            node.put("intentId", part.get("intentId").textValue());
            node.put("text", support.quote());
            node.putArray("supports").add(mapper.valueToTree(support));
        }
        return result;
    }
}