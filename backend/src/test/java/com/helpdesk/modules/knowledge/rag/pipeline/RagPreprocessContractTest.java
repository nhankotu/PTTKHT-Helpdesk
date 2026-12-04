package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class RagPreprocessContractTest {
    final ObjectMapper json = new ObjectMapper();
    final RagGuards guards = new RagGuards();
    Input input(String q) { return new Input(1L, 2L, q, List.of(new Source("question", q))); }
    ObjectNode raw(String q, String query) throws Exception {
        var root = (ObjectNode) json.readTree("""
          {"decision":"READY","normalizedQuestion":"","intents":[{"id":"i1","code":"OTHER_POLICY","query":"","factRefs":[]}],
          "facts":[],"missingFields":[],"ambiguities":[],"confidence":0.95}
          """);
        root.put("normalizedQuestion", q); ((ObjectNode) root.path("intents").get(0)).put("query", query); return root;
    }
    void fact(ObjectNode root, String field, String value) {
        root.withArray("facts").addObject().put("id", "f1").put("field", field).put("value", value).put("sourceId", "question");
        ((ObjectNode) root.path("intents").get(0)).withArray("factRefs").add("f1");
    }
    @Test void staffQuestionCannotSupplyCustomerFactAcrossTurns() throws Exception {
        String q = "Tôi chưa rõ.";
        var context = new Input(1L, 2L, q, List.of(new Source("message:10", "Hỏi phí ship"),
                new Source("staff:message:11", "Đơn 500k phải không?"), new Source("message:12", q)));
        assertThat(context.hasCustomerHistory()).isTrue();
        var reply = raw(q, "phí giao hàng");
        fact(reply, "orderValue", "500k");
        ((ObjectNode)reply.path("facts").get(0)).put("sourceId", "staff:message:11");
        assertThatThrownBy(() -> guards.plan(context, RagFactOffsets.resolve(context, reply)))
                .isInstanceOf(GateFailure.class);
        assertThatThrownBy(() -> guards.plan(context, raw("Đơn 500k, phí bao nhiêu?", "phí giao hàng")))
                .isInstanceOf(GateFailure.class);
    }
    @Test void giftPolicyTitleNeedsNoPersonalFactButSpecificClaimsStillDo() throws Exception {
        String q = "Mua làm quà tặng cần trả trước bao nhiêu?";
        var reply = raw(q, "chính sách thanh toán trước cho đơn hàng quà tặng");
        var intent = (ObjectNode)reply.path("intents").get(0);
        intent.put("code", "GIFT_PREPAYMENT");
        assertThat(guards.plan(input(q), reply).intents().get(0).query()).isEqualTo("chính sách thanh toán trước");
        intent.put("query", "đơn quà tặng của khách đã thanh toán trước");
        assertThatThrownBy(() -> guards.plan(input(q), reply)).isInstanceOf(GateFailure.class);
    }
    @Test void acceptsSpokenCurrencyWithScaleAndCurrencyUnit() throws Exception {
        String q = "Đơn của tôi là 8 triệu đồng.";
        var reply = raw(q, "thanh toán hóa đơn công ty");
        fact(reply, "orderValue", "8 triệu đồng");
        assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), reply)).facts())
                .extracting(Fact::value).containsExactly("8 triệu đồng");
    }
    @Test void computesUtf16OffsetsWithoutMutatingModelReply() throws Exception {
        String q = "📦 Máy online của tôi"; var raw = raw(q, "chính sách máy mua online"); fact(raw, "purchaseChannel", "online");
        var resolved = RagFactOffsets.resolve(input(q), raw);
        assertThat(resolved.path("facts").get(0).path("start").asInt()).isEqualTo(q.indexOf("online"));
        assertThat(resolved.path("facts").get(0).size()).isEqualTo(6);
        assertThat(raw.path("facts").get(0).size()).isEqualTo(4);
        assertThat(guards.plan(input(q), resolved).facts()).hasSize(1);
    }
    @Test void refusesRepeatedMissingOrRewrittenQuotes() throws Exception {
        for (String q : List.of("online online", "mua tại cửa hàng", "mua ONLINE")) {
            var raw = raw(q, "chính sách"); fact(raw, "purchaseChannel", "online");
            assertThatThrownBy(() -> RagFactOffsets.resolve(input(q), raw)).isInstanceOf(GateFailure.class);
        }
    }
    @Test void refusesProviderSuppliedOffsetsAndUnknownSource() throws Exception {
        var raw = raw("mua online", "chính sách"); fact(raw, "purchaseChannel", "online");
        ((ObjectNode) raw.path("facts").get(0)).put("start", 4).put("end", 10);
        assertThatThrownBy(() -> RagFactOffsets.resolve(input("mua online"), raw)).isInstanceOf(GateFailure.class);
        ((ObjectNode) raw.path("facts").get(0)).remove(List.of("start", "end"));
        ((ObjectNode) raw.path("facts").get(0)).put("sourceId", "internal:1");
        assertThatThrownBy(() -> RagFactOffsets.resolve(input("mua online"), raw)).isInstanceOf(GateFailure.class);
    }
    @Test void receivedAndOnlineInQueryRequireMatchingFacts() throws Exception {
        for (String q : List.of("Tôi chưa nhận hàng", "Máy mua online")) {
            var raw = raw(q, "chính sách " + q);
            assertThatThrownBy(() -> guards.plan(input(q), raw)).isInstanceOf(GateFailure.class);
            fact(raw, q.contains("online") ? "purchaseChannel" : "received", q.contains("online") ? "online" : "chưa nhận hàng");
            assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), raw)).facts()).hasSize(1);
        }
    }
    @Test void membershipQuoteKeepsNegationAndAllowsNormalCustomerName() throws Exception {
        for (String member : List.of("không phải Smem hay SVip", "Khách thường")) {
            String q = "Tôi là " + member + ", phí giao hàng?";
            var raw = raw(q, "phí giao hàng cho " + member); fact(raw, "membershipTier", member);
            assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), raw)).facts()).hasSize(1);
        }
        String q = "Tôi không phải Smem hay SVip, phí giao hàng?";
        var raw = raw(q, "phí giao hàng Smem"); fact(raw, "membershipTier", "Smem");
        assertThatThrownBy(() -> guards.plan(input(q), RagFactOffsets.resolve(input(q), raw))).isInstanceOf(GateFailure.class);
    }
    @Test void rejectsFactPolarityReversalInQuery() throws Exception {
        String q = "Tôi chưa nhận hàng, đã nhận hay chưa thì hủy thế nào?";
        var raw = raw(q, "hủy đơn đã nhận hàng"); fact(raw, "received", "chưa nhận hàng");
        assertThatThrownBy(() -> guards.plan(input(q), RagFactOffsets.resolve(input(q), raw))).isInstanceOf(GateFailure.class);
    }
    @Test void onlySourceBackedModelDigitsAreExemptFromBusinessFactReferences() throws Exception {
        String q = "iPhone 15 có được đổi trả sau 10 ngày không?";
        assertThat(guards.plan(input(q), raw(q, "chính sách đổi trả iPhone 15")).intents()).hasSize(1);
        assertThatThrownBy(() -> guards.plan(input(q), raw(q, "chính sách đổi trả iPhone 16"))).isInstanceOf(GateFailure.class);
        assertThatThrownBy(() -> guards.plan(input(q), raw(q, "chính sách đổi trả iPhone 15 sau 10 ngày"))).isInstanceOf(GateFailure.class);
    }
    @Test void readyCanKeepIndependentAmbiguityButOtherDecisionsCannotCarryIntents() throws Exception {
        String q = "Chính sách đổi trả laptop? Còn phần kia thì sao?";
        var raw = raw(q, "chính sách đổi trả laptop"); raw.withArray("ambiguities").add("Phần kia chưa rõ chủ đề");
        assertThat(guards.plan(input(q), raw).decision()).isEqualTo(Decision.READY);
        for (String decision : List.of("ASK_CLARIFICATION", "OUT_OF_SCOPE")) {
            raw.put("decision", decision);
            assertThatThrownBy(() -> guards.plan(input(q), raw)).isInstanceOf(GateFailure.class);
        }
    }
    @Test void newlyPlacedIsNotElapsedDays() throws Exception {
        String q = "moi dat hang chua nhan"; var raw = raw(q, "chính sách hủy đơn"); fact(raw, "elapsedDays", "moi dat");
        assertThatThrownBy(() -> guards.plan(input(q), RagFactOffsets.resolve(input(q), raw))).isInstanceOf(GateFailure.class);
    }
    @Test void unrelatedNegationDoesNotNegatePurchaseChannel() throws Exception {
        String q = "Tôi chưa nhận hàng và mua online";
        var raw = raw(q, "chính sách mua online"); fact(raw, "purchaseChannel", "online");
        assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), raw)).facts()).hasSize(1);
    }
    @Test void unrelatedNegationDoesNotReverseReceivedStatusInQuery() throws Exception {
        String q = "Tôi đã nhận hàng nhưng không còn nhu cầu";
        var raw = raw(q, "chính sách đổi trả đã nhận hàng nhưng không còn nhu cầu"); fact(raw, "received", "đã nhận hàng");
        assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), raw)).facts()).hasSize(1);
    }
    @Test void purchaseChannelPolarityCannotBeReversed() throws Exception {
        String q = "Tôi không mua online";
        var raw = raw(q, "chính sách mua online"); fact(raw, "purchaseChannel", "không mua online");
        assertThatThrownBy(() -> guards.plan(input(q), RagFactOffsets.resolve(input(q), raw))).isInstanceOf(GateFailure.class);
    }
    @Test void queryCannotDiscardHypotheticalConditionFromFact() throws Exception {
        String q = "Nếu chưa nhận hàng thì hủy thế nào?";
        var raw = raw(q, "chính sách hủy đơn chưa nhận hàng"); fact(raw, "received", "Nếu chưa nhận hàng");
        assertThatThrownBy(() -> guards.plan(input(q), RagFactOffsets.resolve(input(q), raw))).isInstanceOf(GateFailure.class);
        ((ObjectNode) raw.path("intents").get(0)).put("query", "chính sách hủy đơn nếu chưa nhận hàng");
        assertThat(guards.plan(input(q), RagFactOffsets.resolve(input(q), raw)).facts()).hasSize(1);
    }
}
