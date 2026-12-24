package com.helpdesk.modules.identity.controller;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class PurchaseHistoryLookupTest {

    @Test
    void returnsEmptyWithoutQueryingDatabaseWhenKeywordTooShort() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        PurchaseHistoryController controller = new PurchaseHistoryController(jdbc);

        assertThat(controller.searchForStaff(" ")).isEmpty();
        assertThat(controller.searchForStaff("A")).isEmpty();
        verifyNoInteractions(jdbc);
    }

    @Test
    @SuppressWarnings("unchecked")
    void queriesMatchingOrdersForStaffWithTrimmedKeyword() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        var sample = new PurchaseHistoryController.StaffPurchaseLookupDto(
                "ORD-2026-001",
                Instant.parse("2026-12-20T10:00:00Z"),
                "iPhone 16 Pro 256GB",
                28990000L,
                "Nguyễn Văn A",
                "0901234567",
                "a@example.test"
        );
        when(jdbc.query(anyString(), any(RowMapper.class), eq("ORD-2026"), eq("ORD-2026")))
                .thenReturn(List.of(sample));

        PurchaseHistoryController controller = new PurchaseHistoryController(jdbc);
        List<PurchaseHistoryController.StaffPurchaseLookupDto> result = controller.searchForStaff("  ORD-2026  ");

        assertThat(result).containsExactly(sample);
        verify(jdbc).query(anyString(), any(RowMapper.class), eq("ORD-2026"), eq("ORD-2026"));
    }
}
