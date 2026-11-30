package com.helpdesk.modules.knowledge.rag.pipeline;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.*;
import static org.assertj.core.api.Assertions.*;

class AnswerExcerptsTest {
    private final ObjectMapper mapper = new ObjectMapper();
    private final Evidence section = new Evidence(12, 3, "CPS", "hash", 2, "Đổi trả",
            "## Đổi trả\n| Phụ kiện < 1 triệu | 1 năm | 30 ngày |\nNguồn: https://example.invalid", BigDecimal.ONE);

    @Test void bindsSelectionToExactPublishedTableRowAndVersion() throws Exception {
        var excerpts = new AnswerExcerpts(List.of(section));
        var selection = mapper.readTree("""
                {"decision":"ANSWER","answerParts":[{"intentId":"i1","excerptId":"12.1"}],
                 "missingFields":[],"reasonCode":"SUPPORTED","confidence":0.9}
                """);
        var resolved = excerpts.resolve(mapper, selection);
        var support = resolved.at("/answerParts/0/supports/0");
        assertThat(support.path("versionId").asLong()).isEqualTo(3);
        assertThat(support.path("quote").asText()).isEqualTo("| Phụ kiện < 1 triệu | 1 năm | 30 ngày |");
        assertThat(resolved.at("/answerParts/0/text").asText()).isEqualTo(support.path("quote").asText());
    }

    @Test void rejectsSelectionOutsideCurrentContext() throws Exception {
        var response = mapper.readTree("""
                {"decision":"ANSWER","answerParts":[{"intentId":"i1","excerptId":"99.1"}]}
                """);
        assertThatThrownBy(() -> new AnswerExcerpts(List.of(section)).resolve(mapper, response))
                .isInstanceOf(GateFailure.class).hasMessage("CITATION_INVALID");
    }
}