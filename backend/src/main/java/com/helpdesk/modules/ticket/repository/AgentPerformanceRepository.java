package com.helpdesk.modules.ticket.repository;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Repository
public class AgentPerformanceRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public AgentPerformanceRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record DailyResolutions(int day, long count) {}

    public record AgentPerformance(long resolvedToday, long resolvedMonth, long onTime,
                                   long withDeadline, long ratingCount, Double averageRating,
                                   List<DailyResolutions> daily) {}

    public AgentPerformance load(long agentId, Instant dayStart, Instant dayEnd,
                                 Instant monthStart, Instant monthEnd) {
        // Attribute work to the resolver, even if ownership changes later.
        String sql = """
                WITH resolutions AS (
                    SELECT ticket_id, created_at
                    FROM ticket_event
                    WHERE actor_id = :agent AND action_type = 'STATUS_CHANGE'
                      AND field_name = 'status' AND new_value = 'RESOLVED'
                      AND ((created_at >= :dayStart AND created_at < :dayEnd)
                        OR (created_at >= :monthStart AND created_at < :monthEnd))
                ), monthly AS (
                    SELECT ticket_id, MAX(created_at) AS resolved_at
                    FROM resolutions
                    WHERE created_at >= :monthStart AND created_at < :monthEnd
                    GROUP BY ticket_id
                )
                SELECT today.today_count,
                       DAY(DATE_ADD(m.resolved_at, INTERVAL 7 HOUR)) AS local_day,
                       COUNT(m.ticket_id) AS resolved_count,
                       COUNT(CASE WHEN m.resolved_at <= s.deadline_at THEN 1 END) AS on_time,
                       COUNT(s.deadline_at) AS with_deadline,
                       COUNT(r.score) AS rating_count, SUM(r.score) AS rating_sum
                FROM (SELECT COUNT(DISTINCT ticket_id) AS today_count FROM resolutions
                      WHERE created_at >= :dayStart AND created_at < :dayEnd) today
                LEFT JOIN monthly m ON TRUE
                LEFT JOIN ticket_sla s ON s.ticket_id = m.ticket_id AND s.metric = 'RESOLUTION'
                LEFT JOIN satisfaction_rating r ON r.ticket_id = m.ticket_id AND r.submitted_at IS NOT NULL
                GROUP BY today.today_count, local_day
                ORDER BY local_day
                """;
        return jdbc.query(sql, Map.of(
                "agent", agentId, "dayStart", Timestamp.from(dayStart), "dayEnd", Timestamp.from(dayEnd),
                "monthStart", Timestamp.from(monthStart), "monthEnd", Timestamp.from(monthEnd)), rs -> {
            List<DailyResolutions> daily = new ArrayList<>();
            long today = 0, resolved = 0, onTime = 0, withDeadline = 0, ratings = 0, score = 0;
            while (rs.next()) {
                today = rs.getLong("today_count");
                long count = rs.getLong("resolved_count");
                if (count == 0) continue;
                daily.add(new DailyResolutions(rs.getInt("local_day"), count));
                resolved += count;
                onTime += rs.getLong("on_time");
                withDeadline += rs.getLong("with_deadline");
                ratings += rs.getLong("rating_count");
                score += rs.getLong("rating_sum");
            }
            return new AgentPerformance(today, resolved, onTime, withDeadline, ratings,
                    ratings == 0 ? null : (double) score / ratings, daily);
        });
    }
}
