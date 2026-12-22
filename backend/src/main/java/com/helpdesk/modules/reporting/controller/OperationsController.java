package com.helpdesk.modules.reporting.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@RestController
public class OperationsController {
    private static final ZoneId LOCAL = ZoneId.of("Asia/Ho_Chi_Minh");
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public OperationsController(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public record Workload(long waiting, long working, long late) {}
    public record Employee(long id, String name, long working, long resolved, long onTime,
                           long withDeadline, Double rating, long reviews) {}
    public record Volume(LocalDate day, long incoming, long resolved) {}
    public record Operations(Workload current, List<Volume> days, List<Employee> employees) {}

    @GetMapping("/api/v1/reports/operations")
    @PreAuthorize("hasRole('SUPERVISOR')")
    @Transactional(readOnly = true)
    public Operations operations(@RequestParam(defaultValue = "7") int days) {
        if (days != 7 && days != 30 && days != 90) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chọn 7, 30 hoặc 90 ngày");
        }
        var now = clock.instant();
        var start = LocalDate.ofInstant(now, LOCAL).minusDays(days - 1L);
        var from = Timestamp.from(start.atStartOfDay(LOCAL).toInstant());
        var until = Timestamp.from(now);
        var workload = jdbc.queryForObject("""
                SELECT COUNT(CASE WHEN status='NEW' AND assigned_agent_id IS NULL THEN 1 END),
                       COUNT(CASE WHEN status='IN_PROGRESS' THEN 1 END),
                       COUNT(CASE WHEN EXISTS (SELECT 1 FROM ticket_sla s WHERE s.ticket_id=t.id
                             AND s.tracking_status='RUNNING' AND s.deadline_at < ?) THEN 1 END)
                FROM ticket t WHERE status IN ('NEW','IN_PROGRESS')
                """, (r,i) -> new Workload(r.getLong(1), r.getLong(2), r.getLong(3)), until);

        // Count each ticket once per period, on its most recent resolution date.
        var volume = jdbc.query("""
                WITH RECURSIVE dates AS (
                    SELECT CAST(? AS DATE) AS d
                    UNION ALL SELECT DATE_ADD(d, INTERVAL 1 DAY) FROM dates WHERE d < ?
                ), activity AS (
                    SELECT created_at AS occurred, 1 AS incoming FROM ticket WHERE created_at BETWEEN ? AND ?
                    UNION ALL
                    SELECT MAX(created_at), 0 FROM ticket_event
                    WHERE action_type='STATUS_CHANGE' AND field_name='status' AND new_value='RESOLVED'
                      AND created_at BETWEEN ? AND ? GROUP BY ticket_id
                )
                SELECT d, COUNT(CASE WHEN incoming=1 THEN 1 END), COUNT(CASE WHEN incoming=0 THEN 1 END)
                FROM dates LEFT JOIN activity ON DATE(DATE_ADD(occurred, INTERVAL 7 HOUR))=d
                GROUP BY d ORDER BY d
                """, (r,i) -> new Volume(r.getObject(1, LocalDate.class), r.getLong(2), r.getLong(3)),
                start, start.plusDays(days-1L), from, until, from, until);

        // As in personal statistics, credit the person who resolved the ticket.
        var employees = jdbc.query("""
                WITH resolutions AS (
                    SELECT actor_id, ticket_id, MAX(created_at) AS finished
                    FROM ticket_event WHERE action_type='STATUS_CHANGE' AND field_name='status'
                      AND new_value='RESOLVED' AND created_at BETWEEN ? AND ?
                    GROUP BY actor_id, ticket_id
                ), active_work AS (
                    SELECT assigned_agent_id, COUNT(*) AS working FROM ticket
                    WHERE status='IN_PROGRESS' GROUP BY assigned_agent_id
                )
                SELECT u.id, u.full_name, COALESCE(w.working,0) AS working_count, COUNT(a.ticket_id) AS completed,
                       COUNT(CASE WHEN a.finished <= s.deadline_at THEN 1 END), COUNT(s.deadline_at),
                       AVG(r.score), COUNT(r.score)
                FROM app_user u JOIN user_role ur ON ur.user_id=u.id JOIN role rl ON rl.id=ur.role_id AND rl.code='AGENT'
                LEFT JOIN active_work w ON w.assigned_agent_id=u.id
                LEFT JOIN resolutions a ON a.actor_id=u.id
                LEFT JOIN ticket_sla s ON s.ticket_id=a.ticket_id AND s.metric='RESOLUTION'
                LEFT JOIN satisfaction_rating r ON r.ticket_id=a.ticket_id AND r.submitted_at IS NOT NULL
                WHERE u.is_active=1 OR w.working>0 OR a.actor_id IS NOT NULL
                GROUP BY u.id, u.full_name, w.working ORDER BY completed DESC, working_count DESC, u.id
                """, (r,i) -> new Employee(r.getLong(1),r.getString(2),r.getLong(3),r.getLong(4),
                        r.getLong(5),r.getLong(6),r.getObject(7, Double.class),r.getLong(8)), from, until);
        return new Operations(workload, volume, employees);
    }
}
