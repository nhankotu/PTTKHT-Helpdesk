package com.helpdesk.modules.knowledge.service;

import com.helpdesk.common.exception.BusinessException;
import com.helpdesk.common.exception.ErrorCode;
import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.identity.service.IdentityDirectoryService;
import com.helpdesk.modules.knowledge.dto.KnowledgeDtos.KbVersionCreateOrUpdateRequest;
import com.helpdesk.modules.knowledge.dto.KnowledgeDtos.KbVersionDto;
import com.helpdesk.modules.knowledge.entity.KbVersion;
import com.helpdesk.modules.knowledge.entity.KbVersionStatus;
import com.helpdesk.modules.knowledge.repository.KbArticleRepository;
import com.helpdesk.modules.knowledge.repository.KbChunkRepository;
import com.helpdesk.modules.knowledge.repository.KbVersionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class KnowledgeBaseOwnershipTest {

    @Mock private KbArticleRepository kbArticleRepository;
    @Mock private KbVersionRepository kbVersionRepository;
    @Mock private KbChunkRepository kbChunkRepository;
    @Mock private IdentityDirectoryService identityDirectoryService;

    private KnowledgeBaseService knowledgeBaseService;
    private final Instant fixedNow = Instant.parse("2026-11-22T06:00:00Z");

    @BeforeEach
    void setUp() {
        knowledgeBaseService = new KnowledgeBaseService(
                kbArticleRepository,
                kbVersionRepository,
                kbChunkRepository,
                identityDirectoryService,
                Clock.fixed(fixedNow, ZoneOffset.UTC)
        );
    }

    @Test
    @DisplayName("ISS-05: Agent B bị chặn 403 khi sửa hoặc gửi duyệt DRAFT của Agent A")
    void agentBlockedFromEditingOrSubmittingOthersDraft() {
        KbVersion draftByAgentA = new KbVersion(30L, 1, "Bản nháp", "Tóm tắt", "Nội dung", 10L, fixedNow);
        ReflectionTestUtils.setField(draftByAgentA, "id", 71L);
        when(kbVersionRepository.findById(71L)).thenReturn(Optional.of(draftByAgentA));

        HelpdeskUserPrincipal agentB = new HelpdeskUserPrincipal(20L, "b@ex.com", Set.of("AGENT"), Set.of(1L), null);
        KbVersionCreateOrUpdateRequest updateReq = new KbVersionCreateOrUpdateRequest("Sửa trái phép", null, "Hack");

        assertThatThrownBy(() -> knowledgeBaseService.updateDraftVersion(agentB, 71L, updateReq))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);

        assertThatThrownBy(() -> knowledgeBaseService.submitForReview(agentB, 71L))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    @DisplayName("ISS-05: Chính chủ Agent A và Supervisor đều có quyền chỉnh sửa & gửi duyệt DRAFT")
    void ownerAgentAndSupervisorCanEditAndSubmitDraft() {
        KbVersion draftByAgentA = new KbVersion(30L, 1, "Bản nháp", "Tóm tắt", "Nội dung", 10L, fixedNow);
        ReflectionTestUtils.setField(draftByAgentA, "id", 72L);
        when(kbVersionRepository.findById(72L)).thenReturn(Optional.of(draftByAgentA));
        when(kbVersionRepository.save(any(KbVersion.class))).thenAnswer(inv -> inv.getArgument(0));

        HelpdeskUserPrincipal agentA = new HelpdeskUserPrincipal(10L, "a@ex.com", Set.of("AGENT"), Set.of(1L), null);
        KbVersionDto edited = knowledgeBaseService.updateDraftVersion(
                agentA, 72L, new KbVersionCreateOrUpdateRequest("Tiêu đề mới", "Tóm tắt mới", "Nội dung mới")
        );
        assertThat(edited.title()).isEqualTo("Tiêu đề mới");

        HelpdeskUserPrincipal supervisor = new HelpdeskUserPrincipal(9L, "sup@ex.com", Set.of("SUPERVISOR"), Set.of(1L), null);
        KbVersionDto submitted = knowledgeBaseService.submitForReview(supervisor, 72L);
        assertThat(submitted.status()).isEqualTo(KbVersionStatus.IN_REVIEW);
    }
}
