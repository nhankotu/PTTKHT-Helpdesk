package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;

/** Resolve exact quotes, never repair model text or guess which repeated occurrence was meant. */
public final class RagFactOffsets {
    private RagFactOffsets() {}
    public static JsonNode resolve(Input input, JsonNode raw) {
        if (raw == null || !raw.isObject() || !raw.path("facts").isArray() || raw.path("facts").size() > 20)
            throw new GateFailure("QUERY_PLAN_INVALID");
        ObjectNode resolved = raw.deepCopy();
        for (JsonNode node : resolved.path("facts")) {
            if (!node.isObject() || node.size() != 4 || !node.has("id") || !node.has("field")
                    || !node.path("sourceId").isTextual() || !node.path("value").isTextual())
                throw new GateFailure("QUERY_PLAN_INVALID");
            String value = node.path("value").textValue(), sourceId = node.path("sourceId").textValue();
            if (value.isBlank() || value.length() > 500) throw new GateFailure("QUERY_PLAN_INVALID");
            var sources = input.sources().stream().filter(s -> s.id().equals(sourceId)).toList();
            if (sources.size() != 1) throw new GateFailure("QUERY_PLAN_INVALID", "FACT_SOURCE_INVALID");
            String source = sources.get(0).text();
            int start = source.indexOf(value);
            if (start < 0) throw new GateFailure("QUERY_PLAN_INVALID", "FACT_QUOTE_NOT_FOUND");
            if (source.indexOf(value, start + 1) >= 0) throw new GateFailure("QUERY_PLAN_INVALID", "FACT_QUOTE_AMBIGUOUS");
            ((ObjectNode) node).put("start", start).put("end", start + value.length());
        }
        return resolved;
    }
}
