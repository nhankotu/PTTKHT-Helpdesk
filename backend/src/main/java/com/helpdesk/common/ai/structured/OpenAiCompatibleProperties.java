package com.helpdesk.common.ai.structured;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.ai.openai-compatible")
public record OpenAiCompatibleProperties(String baseUrl, String apiKey, Boolean allowNoKey, String tokenLimitField, String thinkingMode) {
    @org.springframework.boot.context.properties.bind.ConstructorBinding
    public OpenAiCompatibleProperties {}
    public OpenAiCompatibleProperties(String baseUrl, String apiKey, Boolean allowNoKey, String tokenLimitField) {
        this(baseUrl, apiKey, allowNoKey, tokenLimitField, null);
    }
    public String resolvedThinkingMode() {
        if (thinkingMode == null || thinkingMode.isBlank()) return null;
        if (!java.util.Set.of("enabled", "disabled").contains(thinkingMode)) throw new IllegalArgumentException("Invalid thinking mode");
        return thinkingMode;
    }
    public String resolvedBaseUrl() { return (baseUrl == null || baseUrl.isBlank() ? "https://api.openai.com/v1" : baseUrl).replaceAll("/+$", ""); }
    public String resolvedTokenLimitField() {
        String value = tokenLimitField == null || tokenLimitField.isBlank() ? "max_completion_tokens" : tokenLimitField;
        if (!java.util.Set.of("max_completion_tokens", "max_tokens").contains(value)) throw new IllegalArgumentException("Invalid token limit field");
        return value;
    }
}
