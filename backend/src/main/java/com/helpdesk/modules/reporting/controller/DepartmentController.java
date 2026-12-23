package com.helpdesk.modules.reporting.controller;

import com.helpdesk.common.security.SecurityUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.sql.Timestamp;
import java.time.YearMonth;
import java.time.ZoneId;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/v1/department")
@PreAuthorize("hasRole('DEPARTMENT_SUPERVISOR')")
public class DepartmentController {
    private final JdbcTemplate jdbc;

    public DepartmentController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record DepartmentEmployee(long teamId, String team, long agentId, String name,
                           long open, long completed, long cancelled, long resolvedByAgent, boolean active) {}
    public record AssignedTicket(long id, long teamId, String code, String subject, String status, int version) {}
    public record ManagedTeam(long id, String name) {}

    public record DepartmentWorkload(long total, long waiting, long urgent, List<OpenDepartmentTicket> tickets) {}
    public record OpenDepartmentTicket(long id, String code, String subject, String team, String assignee, String priority) {}
    public enum WorkloadFilter { ALL, WAITING, ASSIGNED, URGENT }

    private static final String OPEN_SCOPE = """
            FROM ticket t JOIN support_team s ON s.id = t.team_id
            LEFT JOIN app_user a ON a.id = t.assigned_agent_id
            WHERE s.is_active = true AND s.supervisor_id = ? AND t.status IN ('NEW','IN_PROGRESS')
            """;

    @GetMapping("/workload")
    @Transactional(readOnly = true)
    public DepartmentWorkload workload(@RequestParam(defaultValue = "ALL") WorkloadFilter filter,
                                       @RequestParam(defaultValue = "0") int page) {
        Long lead = SecurityUtils.requireCurrentPrincipal().userId();
        String condition = switch (filter) {
            case ALL -> "";
            case WAITING -> " AND t.assigned_agent_id IS NULL";
            case ASSIGNED -> " AND t.assigned_agent_id IS NOT NULL";
            case URGENT -> " AND t.priority = 'URGENT'";
        };
        long[] counts = jdbc.queryForObject("""
                SELECT COUNT(*), COUNT(CASE WHEN t.assigned_agent_id IS NULL THEN 1 END),
                       COUNT(CASE WHEN t.priority = 'URGENT' THEN 1 END)
                """ + OPEN_SCOPE, (rs, n) -> new long[]{rs.getLong(1), rs.getLong(2), rs.getLong(3)}, lead);
        var tickets = jdbc.query("""
                SELECT t.id, t.ticket_code, t.subject, s.name, a.full_name, t.priority
                """ + OPEN_SCOPE + condition + " ORDER BY t.updated_at DESC, t.id DESC LIMIT 20 OFFSET ?",
                (rs, n) -> new OpenDepartmentTicket(rs.getLong(1), rs.getString(2), rs.getString(3),
                        rs.getString(4), rs.getString(5), rs.getString(6)), lead, Math.max(0L, page) * 20);
        return new DepartmentWorkload(counts[0], counts[1], counts[2], tickets);
    }

    public record DepartmentPerformance(long teamId, String team, long agentId, String name,
            long resolved, long onTime, long withDeadline, long ratings, long scoreSum) {}

    @GetMapping("/performance")
    public List<DepartmentPerformance> performance(
            @RequestParam @DateTimeFormat(pattern = "uuuu-MM") YearMonth month) {
        var zone = ZoneId.of("Asia/Ho_Chi_Minh");
        Long lead = SecurityUtils.requireCurrentPrincipal().userId();
        return jdbc.query("""
                WITH monthly AS (
                    SELECT t.team_id, e.actor_id, e.ticket_id, MAX(e.created_at) AS resolved_at
                    FROM ticket_event e JOIN ticket t ON t.id = e.ticket_id
                    JOIN support_team scope ON scope.id = t.team_id
                    WHERE scope.is_active = true AND scope.supervisor_id = ?
                      AND e.action_type = 'STATUS_CHANGE' AND e.field_name = 'status' AND e.new_value = 'RESOLVED'
                      AND e.created_at >= ? AND e.created_at < ?
                    GROUP BY t.team_id, e.actor_id, e.ticket_id
                )
                SELECT s.id, s.name, u.id, u.full_name, COUNT(m.ticket_id),
                       COUNT(CASE WHEN m.resolved_at <= sla.deadline_at THEN 1 END),
                       COUNT(sla.deadline_at), COUNT(r.score), COALESCE(SUM(r.score), 0)
                FROM support_team s JOIN team_member tm ON tm.team_id = s.id
                JOIN app_user u ON u.id = tm.user_id
                JOIN user_role ur ON ur.user_id = u.id JOIN role role_agent ON role_agent.id = ur.role_id AND role_agent.code = 'AGENT'
                LEFT JOIN monthly m ON m.team_id = s.id AND m.actor_id = u.id
                LEFT JOIN ticket_sla sla ON sla.ticket_id = m.ticket_id AND sla.metric = 'RESOLUTION'
                LEFT JOIN satisfaction_rating r ON r.ticket_id = m.ticket_id AND r.submitted_at IS NOT NULL
                WHERE s.is_active = true AND s.supervisor_id = ?
                GROUP BY s.id, s.name, u.id, u.full_name
                ORDER BY COUNT(m.ticket_id) DESC, u.full_name, u.id
                """, (rs, n) -> new DepartmentPerformance(rs.getLong(1), rs.getString(2), rs.getLong(3),
                        rs.getString(4), rs.getLong(5), rs.getLong(6), rs.getLong(7), rs.getLong(8), rs.getLong(9)),
                lead, Timestamp.from(month.atDay(1).atStartOfDay(zone).toInstant()),
                Timestamp.from(month.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant()), lead);
    }

    @GetMapping("/teams")
    public List<ManagedTeam> teams() {
        return jdbc.query("SELECT id, name FROM support_team WHERE is_active = true AND supervisor_id = ? ORDER BY name",
                (rs, n) -> new ManagedTeam(rs.getLong(1), rs.getString(2)), SecurityUtils.requireCurrentPrincipal().userId());
    }

    @GetMapping("/unassigned")
    public List<AssignedTicket> unassigned(@RequestParam(defaultValue = "0") int page) {
        return jdbc.query("""
                SELECT t.id, t.team_id, t.ticket_code, t.subject, t.status, t.version
                FROM ticket t JOIN support_team s ON s.id = t.team_id
                WHERE s.is_active = true AND s.supervisor_id = ? AND t.assigned_agent_id IS NULL
                  AND t.status IN ('NEW', 'IN_PROGRESS')
                ORDER BY t.updated_at DESC, t.id DESC LIMIT 21 OFFSET ?
                """, DepartmentController::mapTicket, SecurityUtils.requireCurrentPrincipal().userId(), Math.max(0L, page) * 20);
    }

    private static AssignedTicket mapTicket(java.sql.ResultSet rs, int index) throws java.sql.SQLException {
        return new AssignedTicket(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getInt(6));
    }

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
                          AND e.action_type = 'STATUS_CHANGE' AND e.field_name = 'status' AND e.new_value = 'RESOLVED'), u.is_active
                """ + SCOPE + " GROUP BY s.id, s.name, u.id, u.full_name, u.is_active ORDER BY s.name, u.full_name, u.id",
                (rs, n) -> new DepartmentEmployee(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4),
                        rs.getLong(5), rs.getLong(6), rs.getLong(7), rs.getLong(8), rs.getBoolean(9)), SecurityUtils.requireCurrentPrincipal().userId());
    }

    @GetMapping("/tickets")
    public List<AssignedTicket> tickets(@RequestParam long teamId, @RequestParam long agentId,
                                        @RequestParam(defaultValue = "0") int page) {
        return jdbc.query("SELECT t.id, t.team_id, t.ticket_code, t.subject, t.status, t.version " + SCOPE +
                        " AND s.id = ? AND u.id = ? AND t.id IS NOT NULL ORDER BY t.updated_at DESC, t.id DESC LIMIT 20 OFFSET ?",
                DepartmentController::mapTicket,
                SecurityUtils.requireCurrentPrincipal().userId(), teamId, agentId, Math.max(0L, page) * 20);
    }
}
