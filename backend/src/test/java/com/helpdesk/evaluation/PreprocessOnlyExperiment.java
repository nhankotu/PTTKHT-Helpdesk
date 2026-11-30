package com.helpdesk.evaluation;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.helpdesk.common.ai.*;
import com.helpdesk.common.ai.structured.BoundedJsonHttpTransport.ModelFailure;
import com.helpdesk.common.ai.structured.StructuredModelAdapter.Reply;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import com.helpdesk.modules.knowledge.rag.pipeline.RagGuards;
import com.helpdesk.modules.knowledge.rag.pipeline.RagFactOffsets;
import com.helpdesk.modules.knowledge.rag.pipeline.RagModelAdapters;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

/** Standalone experiment: no Spring context, retrieval, database writes or stage-2 dependency. */
public final class PreprocessOnlyExperiment {
    private static final ObjectMapper JSON = new ObjectMapper();
    @FunctionalInterface interface Stage1 { Reply call(String system, JsonNode payload); }

    static Input preflight(JsonNode record) {
        List<Source> sources = new ArrayList<>();
        for (var source : record.path("sources")) sources.add(new Source(source.path("id").asText(), source.path("text").asText()));
        var input = new Input(record.path("ticket_id").longValue(), record.path("actor_id").longValue(),
                record.path("question").asText(), List.copyOf(sources));
        String fingerprint = RagGuards.hash(input.ticketId() + "\n4\n" + input.question() + "\n" + input.sources());
        if (!fingerprint.equals(record.path("input_hash").asText()))
            throw new IllegalArgumentException("Original PUBLIC input fingerprint differs; no provider request allowed");
        return input;
    }

    static ObjectNode evaluate(JsonNode record, String prompt, Stage1 stage1) {
        return evaluate(record, prompt, stage1, false);
    }
    static ObjectNode evaluate(JsonNode record, String prompt, Stage1 stage1, boolean resolveOffsets) {
        var input = preflight(record);
        var result = JSON.createObjectNode();
        result.put("id", record.path("id").asText()); result.put("question", input.question());
        result.put("stage2_executed", false); result.put("groq_calls", 0);
        result.put("started_at", Instant.now().toString());
        result.put("guard_accepted", false); result.put("operational_error", false);
        result.put("provider_called", false); result.put("input_blocked", false);
        var payload = JSON.createObjectNode(); payload.put("question", input.question()); payload.set("sources", JSON.valueToTree(input.sources()));
        long start = System.nanoTime();
        try {
            try { new RagGuards().input(input); }
            catch (GateFailure failure) {
                result.put("input_blocked", true); result.put("guard_reason", failure.reason()); return result;
            }
            result.put("provider_called", true);
            var reply = stage1.call(prompt, payload);
            result.set("plan", reply.json());
            if (reply.inputTokens() != null) result.put("input_tokens", reply.inputTokens());
            if (reply.outputTokens() != null) result.put("output_tokens", reply.outputTokens());
            try {
                var resolved = resolveOffsets ? RagFactOffsets.resolve(input, reply.json()) : reply.json();
                result.set("resolved_plan", resolved); result.put("fact_resolution_accepted", true);
                result.set("fact_spans", spans(input, resolved));
                new RagGuards().plan(input, resolved); result.put("guard_accepted", true);
            } catch (GateFailure failure) {
                result.put("guard_reason", failure.reason());
                if (failure.detail() != null) result.put("guard_detail", failure.detail());
                for (var frame : failure.getStackTrace()) {
                    if (frame.getClassName().startsWith("com.helpdesk.modules.knowledge.rag.pipeline.Rag") && !frame.getMethodName().equals("fail")) {
                        result.put("guard_location", frame.getMethodName() + " (" + frame.getFileName() + ":" + frame.getLineNumber() + ")"); break;
                    }
                }
            }
        } catch (ModelFailure failure) {
            result.put("operational_error", true); result.put("provider_error", failure.code().name());
            if (failure.httpStatus() != null) result.put("http_status", failure.httpStatus());
        }
        result.put("latency_ms", (System.nanoTime() - start) / 1_000_000);
        result.put("completed_at", Instant.now().toString());
        return result;
    }

    private static JsonNode spans(Input input, JsonNode plan) {
        var checks = JSON.createArrayNode();
        for (var fact : plan.path("facts")) {
            var check = checks.addObject(); check.put("id", fact.path("id").asText());
            var source = input.sources().stream().filter(s -> s.id().equals(fact.path("sourceId").asText())).findFirst();
            int start = fact.path("start").asInt(-1), end = fact.path("end").asInt(-1);
            boolean valid = fact.path("start").isIntegralNumber() && fact.path("end").isIntegralNumber()
                    && source.isPresent() && start >= 0 && end > start && end <= source.get().text().length();
            check.put("valid_range", valid);
            String actual = valid ? source.get().text().substring(start, end) : null;
            if (actual != null) check.put("actual_span", actual);
            check.put("exact_match", valid && actual.equals(fact.path("value").asText()));
        }
        return checks;
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 3 && args.length != 4) throw new IllegalArgumentException("Usage: input.jsonl prompt.txt NEW-output-directory [v3]");
        boolean resolveOffsets = args.length == 4 && args[3].equals("v3");
        Path inputPath = Path.of(args[0]), promptPath = Path.of(args[1]), output = Path.of(args[2]);
        String prompt = Files.readString(promptPath, StandardCharsets.UTF_8);
        if (resolveOffsets && !prompt.equals(RagModelAdapters.preprocessingPrompt())) throw new IllegalArgumentException("Prompt differs from production resource");
        var records = new ArrayList<JsonNode>();
        for (String line : Files.readAllLines(inputPath, StandardCharsets.UTF_8)) if (!line.isBlank()) records.add(JSON.readTree(line));
        if (records.isEmpty() || records.size() > 50 || records.stream().map(r -> r.path("id").asText()).distinct().count() != records.size())
            throw new IllegalArgumentException("Expected 1..50 distinct frozen baseline cases");
        for (var record : records) preflight(record); // Verify the complete input set before any network access.
        Files.createDirectory(output); // Refuse overwrite/resume: never accidentally repeat provider calls.
        Files.writeString(output.resolve("prompt.txt"), prompt, StandardCharsets.UTF_8, StandardOpenOption.CREATE_NEW);
        String key = System.getenv("GEMINI_API_KEY");
        if (key == null || key.isBlank()) throw new IllegalArgumentException("GEMINI_API_KEY missing");
        String model = "gemini-3.5-flash-lite";
        var client = new GeminiClient(new AiProperties("gemini", key, model, null, 5000), JSON);
        var metadata = JSON.createObjectNode().put("started_at", Instant.now().toString())
                .put("prompt_sha256", RagGuards.hash(prompt)).put("input_sha256", RagGuards.hash(Files.readString(inputPath)))
                .put("model", model).put("stage", 1).put("stage2_executed", false).put("groq_calls", 0)
                .put("timeout_ms", 5000).put("max_output_tokens", 2500).put("start_interval_ms", 8000)
                .put("planned_cases", records.size()).put("automatic_retries", 0);
        metadata.put("fact_contract", resolveOffsets ? "model-4-fields/server-offsets-v3" : "model-6-fields-v2");
        Files.writeString(output.resolve("metadata.json"), JSON.writerWithDefaultPrettyPrinter().writeValueAsString(metadata), StandardCharsets.UTF_8);
        int errors = 0, completed = 0; long previous = 0;
        try (var writer = Files.newBufferedWriter(output.resolve("results.jsonl"), StandardCharsets.UTF_8, StandardOpenOption.CREATE_NEW)) {
            for (var record : records) {
                long wait = 8000 - (System.nanoTime() - previous) / 1_000_000;
                if (previous != 0 && wait > 0) Thread.sleep(wait);
                previous = System.nanoTime();
                var result = evaluate(record, prompt, (system, payload) -> client.generateBoundedReply(system, payload.toString(), model, 5000, 2500), resolveOffsets);
                result.set("baseline", record.path("baseline"));
                writer.write(JSON.writeValueAsString(result)); writer.newLine(); writer.flush();
                completed++; errors = result.path("operational_error").asBoolean() ? errors + 1 : 0;
                System.out.println("Completed " + completed + "/" + records.size() + " " + record.path("id").asText());
                if (errors >= 3 || result.path("http_status").asInt() == 429) break;
            }
        }
        metadata.put("completed_cases", completed).put("completed_at", Instant.now().toString()).put("complete", completed == records.size());
        Files.writeString(output.resolve("metadata.json"), JSON.writerWithDefaultPrettyPrinter().writeValueAsString(metadata), StandardCharsets.UTF_8);
    }
}
