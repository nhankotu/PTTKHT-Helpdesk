package com.helpdesk.modules.reporting.controller;

import com.helpdesk.common.security.SecurityUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/department")
@PreAuthorize("hasRole('DEPARTMENT_SUPERVISOR')")
public class DepartmentController {
    private final JdbcTemplate jdbc;

    public DepartmentController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record DepartmentEmployee(long teamId, String team, long agentId, String name,
                           long open, long completed, long cancelled, long resolvedByAgent) {}
    public record AssignedTicket(String code, String subject, String status) {}

    // Always resolve the current supervisor in the database, including on detail requests.
    private static final String SCOPE = """
            FROM support_team s
            JOIN team_member m ON m.team_id = s.id
            JOIN app_user u ON u.id = m.user_id
            JOIN user_role ur ON ur.user_id = u.id
            JOIN role r ON r.id = ur.role_id AND r.code = 'AGENT'
            LEFT JOIN ticket t ON t.team_id = s.id AND t.assigned_agent_id = u.id
            WHERE s.is_active = true AND s.supervisor_id = ?
            """;

    @GetMapping("/employees")
    public List<DepartmentEmployee> employees() {
        return jdbc.query("""
                SELECT s.id, s.name, u.id, u.full_name,
                       COUNT(CASE WHEN t.status IN ('NEW','IN_PROGRESS') THEN 1 END),
                       COUNT(CASE WHEN t.status IN ('RESOLVED','CLOSED') THEN 1 END),
                       COUNT(CASE WHEN t.status = 'CANCELLED' THEN 1 END),
                       (SELECT COUNT(DISTINCT e.ticket_id) FROM ticket_event e
                        JOIN ticket resolved ON resolved.id = e.ticket_id
                        WHERE resolved.team_id = s.id AND e.actor_id = u.id
                          AND e.action_type = 'STATUS_CHANGE' AND e.field_name = 'status' AND e.new_value = 'RESOLVED')
                """ + SCOPE + " GROUP BY s.id, s.name, u.id, u.full_name ORDER BY s.name, u.full_name, u.id",
                (rs, n) -> new DepartmentEmployee(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4),
                        rs.getLong(5), rs.getLong(6), rs.getLong(7), rs.getLong(8)), SecurityUtils.requireCurrentPrincipal().userId());
    }

    @GetMapping("/tickets")
    public List<AssignedTicket> tickets(@RequestParam long teamId, @RequestParam long agentId,
                                        @RequestParam(defaultValue = "0") int page) {
        return jdbc.query("SELECT t.ticket_code, t.subject, t.status " + SCOPE +
                        " AND s.id = ? AND u.id = ? AND t.id IS NOT NULL ORDER BY t.updated_at DESC, t.id DESC LIMIT 20 OFFSET ?",
                (rs, n) -> new AssignedTicket(rs.getString(1), rs.getString(2), rs.getString(3)),
                SecurityUtils.requireCurrentPrincipal().userId(), teamId, agentId, Math.max(0L, page) * 20);
    }
}
