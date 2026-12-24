package com.helpdesk.modules.identity.controller;

import com.helpdesk.common.dto.PageResponse;
import com.helpdesk.common.security.SecurityUtils;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
public class PurchaseHistoryController {
    private final JdbcTemplate jdbc;

    public PurchaseHistoryController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record PurchaseDto(String orderCode, Instant purchasedAt, String productSummary, long totalVnd) {}

    public record StaffPurchaseLookupDto(
            String orderCode,
            Instant purchasedAt,
            String productSummary,
            long totalVnd,
            String customerName,
            String customerPhone,
            String customerEmail
    ) {}

    @GetMapping("/api/v1/customer/purchases")
    @PreAuthorize("hasRole('CUSTOMER')")
    public PageResponse<PurchaseDto> purchases(@RequestParam(defaultValue = "0") int page) {
        Long userId = SecurityUtils.requireCurrentPrincipal().userId();
        var paging = PageRequest.of(Math.max(page, 0), 10);
        String scope = " FROM purchase_history p JOIN customer c ON c.id = p.customer_id WHERE c.user_id = ?";
        var rows = jdbc.query("SELECT p.order_code, p.purchased_at, p.product_summary, p.total_vnd" + scope
                        + " ORDER BY p.purchased_at DESC, p.order_code DESC LIMIT ? OFFSET ?",
                (rs, i) -> new PurchaseDto(rs.getString("order_code"), rs.getTimestamp("purchased_at").toInstant(),
                        rs.getString("product_summary"), rs.getLong("total_vnd")),
                userId, paging.getPageSize(), paging.getOffset());
        long count = jdbc.queryForObject("SELECT COUNT(*)" + scope, Long.class, userId);
        return PageResponse.from(new PageImpl<>(rows, paging, count));
    }

    @GetMapping("/api/v1/staff/purchases/search")
    @PreAuthorize("hasAnyRole('AGENT', 'SUPERVISOR', 'DEPARTMENT_SUPERVISOR')")
    public List<StaffPurchaseLookupDto> searchForStaff(@RequestParam String q) {
        String trimmed = q == null ? "" : q.trim();
        if (trimmed.length() < 2) {
            return List.of();
        }
        String keyword = trimmed.length() > 80 ? trimmed.substring(0, 80) : trimmed;
        return jdbc.query("""
                SELECT p.order_code, p.purchased_at, p.product_summary, p.total_vnd,
                       c.full_name, c.phone, c.email
                FROM purchase_history p
                JOIN customer c ON c.id = p.customer_id
                WHERE UPPER(p.order_code) LIKE CONCAT('%', UPPER(?), '%')
                   OR c.phone LIKE CONCAT('%', ?, '%')
                ORDER BY p.purchased_at DESC, p.order_code DESC
                LIMIT 10
                """,
                (rs, i) -> new StaffPurchaseLookupDto(
                        rs.getString("order_code"),
                        rs.getTimestamp("purchased_at").toInstant(),
                        rs.getString("product_summary"),
                        rs.getLong("total_vnd"),
                        rs.getString("full_name"),
                        rs.getString("phone"),
                        rs.getString("email")
                ),
                keyword, keyword);
    }
}
