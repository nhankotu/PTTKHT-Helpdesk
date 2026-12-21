package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.*;
import com.helpdesk.common.ai.*;
import com.helpdesk.common.ai.structured.ModelAdapterRegistry;
import com.helpdesk.common.ai.structured.StructuredModelAdapter;
import org.junit.jupiter.api.Test;
import java.nio.file.*;
import java.math.BigDecimal;
import java.util.*;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class RagMockPolicyTest {
    @Test void mockCanQuoteEveryReviewedSectionWithoutViolatingItsOwnOutputContract() throws Exception {
        var registry = new PolicyRegistry(json);
        var adapters = new RagModelAdapters(json, new ModelAdapterRegistry(List.of()), new AiProperties("mock", null, null, null, null), registry, mock(AiQuality.class), "", "", "", "");
        var input = new Input(1L, 2L, "Chính sách tham khảo", List.of(new Source("question", "Chính sách tham khảo")));
        var plan = new Plan(Decision.READY, input.question(), List.of(new Intent("i1", IntentCode.OTHER_POLICY, input.question(), List.of())), List.of(), List.of(), List.of(), BigDecimal.ONE);
        for (Evidence section : pool()) {
            var output = adapters.groundedAnswerer().answer(input, plan, List.of(section));
            assertThatCode(() -> new RagGuards().draft(input, plan, List.of(section), output))
                .as("article=%s chunk=%s", section.articleCode(), section.chunkIndex()).doesNotThrowAnyException();
        }
    }
    ObjectMapper json = new ObjectMapper();
    List<Evidence> pool() throws Exception {
        Path file = Path.of("../data/cellphones/kb/articles.jsonl");
        List<Evidence> result = new ArrayList<>(); long id = 1, version = 1;
        for (String row : Files.readAllLines(file)) {
            JsonNode article = json.readTree(row); String content = article.path("content").asText();
            String[] chunks = content.split("\n\n");
            for (int i=0; i<chunks.length; i++) result.add(new Evidence(id++, version, article.path("articleCode").asText(), RagGuards.hash(content), i, chunks[i].split("\n")[0], chunks[i], BigDecimal.ONE));
            version++;
        } return result;
    }
    @Test void mockAnswersReviewedCancellationWithoutCopyingSourceUrlIntoText() throws Exception {
        var registry = new PolicyRegistry(json);
        var adapters = new RagModelAdapters(json, new ModelAdapterRegistry(List.of()), new AiProperties("mock", null, null, null, null), registry, mock(AiQuality.class), "", "", "", "");
        var input = new Input(1L, 2L, "Mình chưa nhận hàng, giờ hủy được không?", List.of(new Source("question", "Mình chưa nhận hàng, giờ hủy được không?")));
        var guards = new RagGuards(); var plan = guards.plan(input, adapters.queryPreprocessor().prepare(input));
        var required = registry.required(plan, pool());
        var draft = guards.draft(input, plan, required, adapters.groundedAnswerer().answer(input, plan, required));
        assertThat(draft.decision()).isEqualTo(Decision.ANSWER);
        assertThat(draft.text()).doesNotContain("https://");
    }
    @Test void multiIntentNeedsThreePolicySectionsAndChangedSourceInvalidatesRule() throws Exception {
        var registry = new PolicyRegistry(json); var adapters = new RagModelAdapters(json, new ModelAdapterRegistry(List.of()), new AiProperties("mock", null, null, null, null), registry, mock(AiQuality.class), "", "", "", "");
        String question = "Máy mua online cần đổi trả: giữ hộp và phí vận chuyển thế nào?";
        var input = new Input(1L, 2L, question, List.of(new Source("question", question)));
        Plan plan = new RagGuards().plan(input, adapters.queryPreprocessor().prepare(input));
        assertThat(plan.intents()).hasSize(3);
        var required = registry.required(plan, pool()); assertThat(required).hasSize(3);
        assertThatThrownBy(() -> registry.required(plan, required.subList(0, 2))).isInstanceOf(GateFailure.class);
        var draft = new RagGuards().draft(input, plan, required, adapters.groundedAnswerer().answer(input, plan, required));
        assertThat(draft.citations()).hasSize(3);
    }
    @Test void stagesCanUseDifferentProvidersWithoutChangingGuards() throws Exception {
        var registry = new PolicyRegistry(json);
        StructuredModelAdapter fake = mock(StructuredModelAdapter.class); when(fake.provider()).thenReturn("openai-compatible");
        when(fake.generate(any())).thenReturn(new StructuredModelAdapter.Reply(json.readTree("{\"decision\":\"FALLBACK\",\"answerParts\":[],\"missingFields\":[],\"reasonCode\":\"NO_SOURCE\",\"confidence\":0}"), 40L, 10L));
        var limits = mock(AiQuality.class);
        when(limits.reserve(org.mockito.ArgumentMatchers.eq("model2"), any(), org.mockito.ArgumentMatchers.anyInt()))
                .thenReturn(new AiQuality.Reservation("2026-12","model2","test",4000,3456));
        var adapters = new RagModelAdapters(json, new ModelAdapterRegistry(List.of(fake)), new AiProperties("mock", null, null, null, null), registry, limits,
                "", "test-model", "mock", "openai-compatible");
        String question = "Mình muốn hủy đơn"; var input = new Input(1L, 2L, question, List.of(new Source("question", question)));
        Plan plan = new RagGuards().plan(input, adapters.queryPreprocessor().prepare(input));
        verify(fake, never()).generate(any());
        new RagGuards().draft(input, plan, registry.required(plan, pool()), adapters.groundedAnswerer().answer(input, plan, registry.required(plan, pool())));
        verify(fake, times(1)).generate(org.mockito.ArgumentMatchers.argThat(request -> request.maxOutputTokens() == 3456));
        assertThat(input.trace().snapshot().get("model2").inputTokens()).isEqualTo(40L);
    }
    @Test void askForMissingInputsOnlyWhenTheyAffectThePolicyLookup() throws Exception {
        var registry = new PolicyRegistry(json);
        var queries = Map.of(
            "Đơn công ty của tôi có thể thanh toán tiền mặt khi xuất hóa đơn không?", List.of("orderValue"),
            "Đơn công ty 7 triệu của tôi thanh toán thế nào khi xuất hóa đơn?", List.of(),
            "Nhập lại laptop thì bị trừ bao nhiêu phần trăm?", List.of("productCondition", "elapsedDays"),
            "Nhập lại laptop cũ trong thời gian tiêu chuẩn bị trừ bao nhiêu phần trăm?", List.of(),
            "Cho mình hỏi thời gian đổi mới phụ kiện?", List.of("productValue", "productCondition"),
            "Quy định giao nhanh tại Hồ Chí Minh là gì?", List.of(),
            "Máy tính bảng của em bị hỏng, bên mình đổi ngay được không?", List.of("productCondition", "elapsedDays"),
            "Điện thoại mới của tôi sau 3 ngày bị hỏng, có được đổi ngay không?", List.of());
        for (var entry : queries.entrySet()) {
            String q = entry.getKey();
            var plan = new Plan(Decision.READY, q, List.of(new Intent("i1", IntentCode.OTHER_POLICY, q, List.of())),
                    List.of(), List.of(), List.of(), BigDecimal.ONE);
            assertThat(registry.missing(new Input(1L, 2L, q, List.of(new Source("question", q))), plan))
                    .as(q).isEqualTo(entry.getValue());
        }
    }

    @Test void onlineReturnShippingRequiresBothPoliciesEvenWithOneIntent() throws Exception {
        var registry = new PolicyRegistry(json);
        var plan = new Plan(Decision.READY, "Mua trực tuyến rồi gửi trả, ai chịu cước?",
                List.of(new Intent("i1", IntentCode.RETURN_SHIPPING, "phí gửi trả", List.of())),
                List.of(), List.of(), List.of(), BigDecimal.ONE);
        assertThat(registry.required(plan, pool())).extracting(e -> e.articleCode()+"#"+e.chunkIndex())
                .containsExactly("CPS-DOI-TRA#4","CPS-GIAO-HANG#9");
    }
    @Test void deliveryAndInstallationLookupIncludesCoverageAndAppointmentSections() throws Exception {
        var registry = new PolicyRegistry(json);
        String q = "Giao toàn quốc và lắp đặt máy lạnh được không?";
        var plan = new Plan(Decision.READY, q, List.of(new Intent("i1", IntentCode.OTHER_POLICY, q, List.of())),
                List.of(), List.of(), List.of(), BigDecimal.ONE);
        assertThat(registry.required(plan, pool())).extracting(e -> e.articleCode()+"#"+e.chunkIndex())
                .containsExactly("CPS-GIAO-HANG#6", "CPS-GIAO-HANG#7");
    }

    @Test void correctedPriceRetainsOnlyCustomerConfirmedSize() throws Exception {
        var registry = new PolicyRegistry(json);
        String latest = "Tôi sửa giá thành 420.000đ.";
        String normalized = "Khách thường đặt đơn 420.000đ, không cồng kềnh. Phí ship bao nhiêu?";
        var plan = new Plan(Decision.READY, normalized, List.of(new Intent("i1", IntentCode.SHIPPING_FEE, "phí ship", List.of())),
                List.of(new Fact("f1", "orderValue", "420.000đ", "question", 0, 8),
                        new Fact("f2", "membershipTier", "Khách thường", "message:1", 0, 12)),
                List.of(), List.of(), BigDecimal.ONE);
        var firstTurn = new Input(1L, 2L, normalized, List.of(new Source("question", normalized)));
        assertThat(registry.missing(firstTurn, plan)).isEmpty();
        var priceOnly = new Plan(plan.decision(), normalized, plan.intents(), List.of(plan.facts().get(0)),
                List.of(), List.of(), BigDecimal.ONE);
        var correction = new Input(1L, 2L, latest, List.of(new Source("question",latest),
                new Source("message:1", "Khách thường đặt đơn 220.000đ, không cồng kềnh. Phí ship bao nhiêu?"),
                new Source("message:3", latest)));
        assertThat(registry.missing(correction, priceOnly)).isEmpty();
        for (var entry : Map.of("Hàng không cồng kềnh.", true, "Nếu hàng không cồng kềnh?", false,
                "Hàng không cồng kềnh. Xin sửa, hàng cồng kềnh.", false).entrySet()) {
            var input = new Input(1L, 2L, latest, List.of(new Source("message:1", entry.getKey()),
                    new Source("staff:message:2", "Hàng không cồng kềnh."), new Source("message:3", latest)));
            assertThat(registry.missing(input, plan).isEmpty()).isEqualTo(entry.getValue());
        }
    }
    @Test void evidenceCannotBeSwappedBetweenIntents() throws Exception {
        var registry=new PolicyRegistry(json);
        var adapters=new RagModelAdapters(json,new ModelAdapterRegistry(List.of()),new AiProperties("mock",null,null,null,null),registry,mock(AiQuality.class),"","","","");
        String question="Máy mua online cần đổi trả: giữ hộp và phí vận chuyển thế nào?";
        var input=new Input(1L,2L,question,List.of(new Source("question",question)));
        Plan plan=new RagGuards().plan(input,adapters.queryPreprocessor().prepare(input));
        List<Evidence> evidence=registry.required(plan,pool());
        var response=(com.fasterxml.jackson.databind.node.ObjectNode)adapters.groundedAnswerer().answer(input,plan,evidence);
        var parts=(com.fasterxml.jackson.databind.node.ArrayNode)response.get("answerParts");
        String first=parts.get(0).path("intentId").asText(), second=parts.get(1).path("intentId").asText();
        ((com.fasterxml.jackson.databind.node.ObjectNode)parts.get(0)).put("intentId",second);
        ((com.fasterxml.jackson.databind.node.ObjectNode)parts.get(1)).put("intentId",first);
        var draft=new RagGuards().draft(input,plan,evidence,response);
        var assembler=new EvidenceAssembler(mock(org.springframework.jdbc.core.JdbcTemplate.class),registry,new RagGuards());
        assertThat(assembler.covers(plan,draft)).isFalse();
    }
}
