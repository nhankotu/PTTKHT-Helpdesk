package com.helpdesk.modules.knowledge.dto;

public record KbDocumentDto(Long id, String articleCode, String title, String summary,
                            String content, int versionNumber, boolean publiclyAvailable) {}
