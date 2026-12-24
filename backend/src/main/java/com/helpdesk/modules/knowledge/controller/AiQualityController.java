package com.helpdesk.modules.knowledge.controller;

import com.helpdesk.common.security.SecurityUtils;
import com.helpdesk.modules.knowledge.rag.pipeline.AiQuality;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.QueryPreprocessor;
import com.helpdesk.modules.knowledge.rag.pipeline.RagContracts.GroundedAnswerer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/ai")
@PreAuthorize("hasRole('SUPERVISOR')")
public class AiQualityController {
    private final AiQuality quality;

    private final QueryPreprocessor first;
    private final GroundedAnswerer second;

    public AiQualityController(AiQuality quality, QueryPreprocessor first, GroundedAnswerer second) {
        this.quality = quality;
        this.first = first;
        this.second = second;
    }

    public record Guardrail(@NotNull @DecimalMin("0.80") @DecimalMax("1.00")
                            @Digits(integer=1, fraction=2) BigDecimal minConfidence) {}

    @GetMapping("/guardrail")
    public Guardrail guardrail() { return new Guardrail(quality.threshold()); }

    @GetMapping("/token-limits")
    public AiQuality.Limits limits() { return quality.limits(); }

    @PutMapping("/token-limits")
    public AiQuality.Limits updateLimits(@Valid @RequestBody AiQuality.Limits limits) {
        quality.configureLimits(limits, SecurityUtils.requireCurrentPrincipal().userId());
        return limits;
    }

    @GetMapping("/quality")
    public Map<String, Object> report(@RequestParam(defaultValue="7") @Min(1) @Max(90) int days) {
        var report = new java.util.HashMap<>(quality.report(days));
        report.put("models", Map.of("model1", first.modelName(), "model2", second.modelName()));
        return report;
    }
}
