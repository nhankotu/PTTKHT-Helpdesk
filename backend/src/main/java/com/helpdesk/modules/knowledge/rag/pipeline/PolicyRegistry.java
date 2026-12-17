package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.util.*;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;

/** Reviewed source bindings only. No evaluation questions or expected answers are loaded. */
@Component
public class PolicyRegistry {
    private final JsonNode rules;
    public PolicyRegistry(ObjectMapper mapper) throws IOException {
        try (var stream = new ClassPathResource("rag/cellphones-policy-v1.json").getInputStream()) { rules = mapper.readTree(stream); }
        if (!rules.isObject()) throw new IllegalStateException("Invalid policy registry");
        for (IntentCode code : IntentCode.values()) if (code != IntentCode.OTHER_POLICY && !rules.path(code.name()).isArray()) throw new IllegalStateException("Missing policy binding: " + code);
    }
    public List<Evidence> required(Plan plan, List<Evidence> pool) {
        Map<Long, Evidence> required = new LinkedHashMap<>();
        String question = RagGuards.fold(plan.normalizedQuestion());
        for (Intent intent : plan.intents()) {
            List<JsonNode> bindings = new ArrayList<>();
            rules.path(intent.code().name()).forEach(bindings::add);
            if (intent.code() == IntentCode.OTHER_POLICY) {
                String lookup = RagGuards.fold(intent.query());
                if (lookup.contains("giao") && (lookup.contains("lien tinh") || lookup.contains("toan quoc"))
                        && lookup.matches(".*\\blap\\b.*")) {
                    rules.required("DELIVERY_AND_INSTALLATION").forEach(bindings::add);
                }
            }
            if (intent.code() == IntentCode.ONLINE_RETURN && (question.contains("tieu chuan") || question.contains("thoi han") || question.contains("thoi gian doi") || question.contains("han doi"))) {
                bindings.add(rules.required("RETURN_WINDOW_TABLE"));
            }
            if (intent.code() == IntentCode.RETURN_SHIPPING &&
                    (question.contains("online") || question.contains("truc tuyen") || question.contains("mua tu xa"))) {
                rules.path(IntentCode.ONLINE_RETURN.name()).forEach(bindings::add);
            }
            for (JsonNode binding : bindings) {
                Evidence match = pool.stream().filter(e -> e.articleCode().equals(binding.path("articleCode").asText())
                        && e.versionHash().equals(binding.path("contentHash").asText()) && e.chunkIndex() == binding.path("chunkIndex").asInt()
                        && RagGuards.hash(e.content()).equals(binding.path("chunkHash").asText())).findFirst().orElseThrow(() -> new GateFailure("RULE_SOURCE_MISMATCH"));
                required.put(match.chunkId(), match);
            }
        }
        return List.copyOf(required.values());
    }
    public List<String> missing(Input input, Plan plan) {
        // Never compute an individualized fee/eligibility from unverified customer assertions in v1.
        String question = RagGuards.fold(input.question() + " " + plan.normalizedQuestion()).replaceAll("\\s+", " ");
        Set<String> present = new HashSet<>(plan.facts().stream().map(Fact::field).toList());
        boolean amountKnown = present.contains("orderValue") || question.matches(".*\\b[0-9][0-9.,]*\\s*(trieu|nghin|ngan|k|dong|vnd|d)\\b.*");
        boolean personal = question.replace("ho chi minh", "").matches(".*\\b(minh|toi|em|don nay|don cua|co chac|dam bao)\\b.*");
        boolean productConditionKnown = question.matches(".*\\b(hang|may|laptop|thoai|macbook|phu kien|san pham) (cu|moi)\\b.*");
        // Decide individual exchange eligibility only after the customer identifies the item and timing.
        boolean asksForExchange = question.matches(".*\\b(muon doi may|doi ngay|co duoc doi|doi duoc khong|doi may duoc khong)\\b.*");
        if (personal && asksForExchange && !present.contains("elapsedDays")
                && !question.matches(".*\\b[0-9]+\\s*(ngay|tuan|thang)\\b.*")) {
            List<String> missing = new ArrayList<>();
            if (!question.matches(".*\\b(laptop|dien thoai|phu kien|dong ho|may tinh bang|macbook)\\b.*")) missing.add("productType");
            if (!productConditionKnown) missing.add("productCondition");
            missing.add("elapsedDays");
            return missing;
        }
        if (personal && plan.intents().size() == 1 && plan.intents().get(0).code() == IntentCode.RETURN_SHIPPING
                && (question.contains("ai tra") || question.contains("ai chiu"))
                && Collections.disjoint(present, List.of("returnReason", "manufacturerFaultConfirmed", "returnApproved"))
                && !question.contains("loi") && !question.contains("hong")) {
            return present.contains("purchaseChannel") ? List.of("returnReason") : List.of("returnReason", "purchaseChannel");
        }
        if (personal && question.contains("phu kien") && question.contains("doi moi") && !amountKnown
                && (question.contains("bao lau") || question.contains("thoi gian") || question.contains("thoi han"))) {
            return productConditionKnown ? List.of("productValue") : List.of("productValue", "productCondition");
        }
        if (personal && question.contains("hoa don") && (question.contains("cong ty") || question.contains("doanh nghiep"))
                && (question.contains("tien mat") || question.contains("thanh toan")) && !amountKnown) {
            return List.of("orderValue");
        }
        if (personal && (question.contains("co chac") || question.contains("dam bao") || question.contains("muon giao") || question.contains("giao kip"))
                && (question.contains("giao nhanh") || question.contains("giao gap"))
                && !question.matches(".*\\b[0-9]+([.,][0-9]+)?\\s*km\\b.*")) {
            return List.of("deliveryArea");
        }
        if (personal && question.contains("con han") && plan.intents().stream().anyMatch(i -> i.code() == IntentCode.ONLINE_RETURN)
                && !present.contains("elapsedDays") && !question.matches(".*\\d.*")) {
            return List.of("elapsedDays", "invoiceDate");
        }
        boolean percentage = question.contains("bao nhieu phan tram") || question.contains("bao nhieu %")
                || question.contains("tru may phan tram");
        if (percentage && question.matches(".*\\b(laptop|dien thoai|may tinh bang|macbook|dong ho)\\b.*")
                && (question.contains("doi tra") || question.contains("nhap lai") || question.contains("tra lai"))) {
            List<String> missing = new ArrayList<>();
            if (!productConditionKnown) missing.add("productCondition");
            if (!present.contains("elapsedDays") && !question.matches(".*(\\b(trong|ngoai) (thoi gian|han)|\\b[0-9]+\\s*(ngay|tuan|thang)\\b).*")) missing.add("elapsedDays");
            return missing;
        }
        if (plan.intents().stream().anyMatch(i -> i.code() == IntentCode.SHIPPING_FEE)
                && !question.contains("chinh sach") && !question.contains("bang phi")
                && (question.contains("bao nhieu") || question.contains("tinh ship"))) {
            if (confirmedNonBulky(input, plan)) present.add("bulkyItem");
            if (!present.contains("membershipTier") && confirmedMembership(input, plan)) present.add("membershipTier");
            return List.of("orderValue", "membershipTier", "bulkyItem").stream().filter(f -> !present.contains(f)).toList();
        }
        return List.of();
    }

    private static final java.util.regex.Pattern MEMBERSHIP =
            java.util.regex.Pattern.compile("\\b(khach thuong|khach vang lai|khach le|smem|svip|snew)\\b");

    private boolean confirmedMembership(Input input, Plan plan) {
        String normalized = RagGuards.fold(plan.normalizedQuestion());
        for (int i = input.sources().size() - 1; i >= 0; i--) {
            Source source = input.sources().get(i);
            if (!source.id().startsWith("message:") && !source.id().equals("question")) continue;
            String[] clauses = RagGuards.fold(source.text()).split("(?<=[,!;?\\n])|(?<=\\.)(?!\\d)");
            for (int j = clauses.length - 1; j >= 0; j--) {
                var match = MEMBERSHIP.matcher(clauses[j]);
                if (!match.find()) continue;
                String tier = match.group();
                return !match.find() && normalized.contains(tier) && !clauses[j].contains("?")
                        && !clauses[j].matches(".*\\b(neu|lieu|gia su|khong|chua)\\b.*");
            }
        }
        return false;
    }

    private boolean confirmedNonBulky(Input input, Plan plan) {
        if (!RagGuards.fold(input.question() + " " + plan.normalizedQuestion()).contains("khong cong kenh")) return false;
        // A corrected price can leave an earlier shipping condition valid. Check the
        // latest customer clause about size, never an agent question or a hypothetical.
        for (int i = input.sources().size() - 1; i >= 0; i--) {
            Source source = input.sources().get(i);
            if (!source.id().startsWith("message:") && !source.id().equals("question")) continue;
            String[] clauses = RagGuards.fold(source.text()).split("(?<=[!?;\\n])|(?<=\\.)(?!\\d)");
            for (int j = clauses.length - 1; j >= 0; j--) {
                String clause = clauses[j];
                if (clause.contains("cong kenh")) return clause.contains("khong cong kenh")
                        && !clause.matches(".*\\b(neu|gia su|lieu)\\b.*") && !clause.contains("?");
            }
        }
        return false;
    }
}
