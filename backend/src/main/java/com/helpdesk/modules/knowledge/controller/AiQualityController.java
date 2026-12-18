package com.helpdesk.modules.knowledge.controller;

import com.helpdesk.common.security.SecurityUtils;
import com.helpdesk.modules.knowledge.rag.pipeline.AiQuality;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/ai")
@PreAuthorize("hasRole('ADMIN')")
public class AiQualityController {
    private final AiQuality quality;

    public AiQualityController(AiQuality quality) { this.quality = quality; }

    public record Guardrail(@NotNull @DecimalMin("0.80") @DecimalMax("1.00")
                            @Digits(integer=1, fraction=2) BigDecimal minConfidence) {}

    @GetMapping("/guardrail")
    public Guardrail guardrail() { return new Guardrail(quality.threshold()); }

    @PutMapping("/guardrail")
    public Guardrail update(@Valid @RequestBody Guardrail body) {
        quality.configure(body.minConfidence(), SecurityUtils.requireCurrentPrincipal().userId());
        return body;
    }

    @GetMapping("/quality")
    public Map<String, Object> report(@RequestParam(defaultValue="7") @Min(1) @Max(90) int days) {
        return quality.report(days);
    }
}
