package com.helpdesk.modules.knowledge.rag.pipeline;

import java.util.*;
import java.util.regex.Pattern;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;

/** Deterministic checks for supported business markers; not a proof of general language entailment. */
final class RagQueryFacts {
    private RagQueryFacts() {}
    private static final Map<String, Pattern> MARKERS = Map.of(
            "received", Pattern.compile("\\b(?:chua|da|khong) nhan\\b"),
            "purchaseChannel", Pattern.compile("\\bonline\\b|\\bmua (?:tu xa|truc tuyen|tai cua hang)\\b"),
            "membershipTier", Pattern.compile("\\b(?:smem|svip|snew|smember|s-member)\\b|khach (?:thuong|le|vang lai)"),
            "bulkyItem", Pattern.compile("cong kenh"),
            "manufacturerFaultConfirmed", Pattern.compile("loi nha san xuat|xac nhan.*loi"),
            "returnApproved", Pattern.compile("(?:thuoc dien|da duyet|da xac nhan).*doi tra"),
            "giftOrder", Pattern.compile("qua tang|mua tang|don tang"));
    private static final Pattern NEGATIVE = Pattern.compile("\\b(?:khong|chua)\\b");
    private static boolean negative(String text, String field) {
        if (field.equals("membershipTier")) return Pattern.compile("(?:khong|chua)(?: phai| la| thuoc)?(?: la)?(?: thanh vien| hang)? (?:smem|svip|snew|smember|s-member|khach)").matcher(text).find();
        if (field.equals("bulkyItem")) return Pattern.compile("(?:khong|chua)(?: phai)?(?: co)?(?: hang)? cong kenh").matcher(text).find();
        if (field.equals("purchaseChannel")) return Pattern.compile("(?:khong|chua)(?: mua)?(?: qua)? (?:online|truc tuyen|tu xa|tai cua hang|cua hang)").matcher(text).find();
        return NEGATIVE.matcher(text).find();
    }
    private static final Pattern MODELS = Pattern.compile("(?iu)\\b(?:iphone|ipad|galaxy|pixel|redmi|poco|oppo|vivo|realme|nokia|oneplus|xiaomi|macbook|thinkpad|ideapad|zenbook|vivobook|surface|playstation|rtx|gtx)\\s+[A-Za-z]*[0-9]+[A-Za-z0-9]*(?:\\s+(?:Pro|Max|Ultra|Plus|Mini))?\\b");

    static String withoutSourceModels(String query, String original) {
        var matcher = MODELS.matcher(query); StringBuilder out = new StringBuilder();
        while (matcher.find()) {
            String replacement = RagGuards.fold(original).contains(RagGuards.fold(matcher.group())) ? " " : matcher.group();
            matcher.appendReplacement(out, java.util.regex.Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out); return out.toString();
    }

    static void validate(String query, List<Fact> referenced) {
        String q = RagGuards.fold(query);
        for (var marker : MARKERS.entrySet()) {
            if (!marker.getValue().matcher(q).find()) continue;
            var facts = referenced.stream().filter(f -> f.field().equals(marker.getKey())).toList();
            if (facts.isEmpty()) throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_MISSING:" + marker.getKey());
            String values = RagGuards.fold(String.join(" ", facts.stream().map(Fact::value).toList()));
            if (Set.of("purchaseChannel", "membershipTier", "bulkyItem").contains(marker.getKey())
                    && negative(q, marker.getKey()) != negative(values, marker.getKey()))
                throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_POLARITY_MISMATCH:" + marker.getKey());
            if (Pattern.compile("\\bneu\\b|gia su|trong truong hop").matcher(values).find()
                    && !Pattern.compile("\\bneu\\b|gia su|trong truong hop").matcher(q).find())
                throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_CONDITION_LOST:" + marker.getKey());
            if (marker.getKey().equals("received")) {
                for (String state : List.of("chua nhan", "da nhan", "khong nhan"))
                    if (q.contains(state) && !values.contains(state)) throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_POLARITY_MISMATCH:received");
            }
            if (marker.getKey().equals("membershipTier")) {
                for (String tier : List.of("smem", "svip", "snew", "smember", "s-member", "khach thuong", "khach le", "khach vang lai"))
                    if (q.contains(tier) && !values.contains(tier)) throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_MISSING:membershipTier");
            }
            if (marker.getKey().equals("purchaseChannel") && q.contains("online")
                    && !Pattern.compile("online|truc tuyen|mua tu xa").matcher(values).find())
                throw new GateFailure("QUERY_PLAN_INVALID", "QUERY_FACT_MISSING:purchaseChannel");
        }
    }

    static void preserveFactNegation(Source source, Fact fact) {
        if (!Set.of("membershipTier", "bulkyItem", "received", "purchaseChannel", "manufacturerFaultConfirmed", "returnApproved").contains(fact.field())) return;
        String before = source.text().substring(0, fact.start());
        int clause = Math.max(Math.max(before.lastIndexOf(','), before.lastIndexOf('.')), Math.max(before.lastIndexOf(';'), before.lastIndexOf('\n')));
        String prefix = RagGuards.fold(before.substring(clause + 1));
        String value = RagGuards.fold(fact.value());
        String connectors = "phai|la|co|thuoc|thanh|vien|hang|mua|duoc|xac|nhan|duyet|do|nha|san|xuat";
        if (fact.field().equals("membershipTier")) connectors += "|smem|svip|snew|smember|hay|hoac";
        boolean directlyNegated = Pattern.compile("\\b(?:khong|chua)(?:\\s+(?:" + connectors + ")){0,8}\\s*$").matcher(prefix).find();
        if (directlyNegated && !NEGATIVE.matcher(value).find()) throw new GateFailure("QUERY_PLAN_INVALID", "FACT_NEGATION_LOST");
        if (Pattern.compile("\\bneu\\b|gia su").matcher(prefix).find()
                && !Pattern.compile("\\bneu\\b|gia su").matcher(value).find()) throw new GateFailure("QUERY_PLAN_INVALID", "FACT_CONDITION_LOST");
    }
}
