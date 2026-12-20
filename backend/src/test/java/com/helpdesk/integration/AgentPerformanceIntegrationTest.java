package com.helpdesk.integration;

import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository;
import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository.AgentPerformance;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import com.helpdesk.modules.ticket.repository.AgentPerformanceRepository.DailyResolutions;

import static org.assertj.core.api.Assertions.assertThat;

class AgentPerformanceIntegrationTest extends AbstractMySqlIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired AgentPerformanceRepository repository;

    @Test
    @Transactional
    void countsUniqueTicketsByResolverWithExclusiveVietnamMonthEnd() {
        long agent = jdbc.queryForObject("SELECT id FROM app_user WHERE email='agent.an@helpdesk.local'", Long.class);
        jdbc.update("""
                INSERT INTO conversation(channel_account_id, external_thread_id)
                SELECT id, 'performance-test' FROM channel_account LIMIT 1
                """);
        jdbc.update("""
                INSERT INTO ticket(ticket_code, conversation_id, channel_id, subject)
                SELECT 'PERF-1', c.id, a.channel_id, 'Example' FROM conversation c
                JOIN channel_account a ON c.channel_account_id=a.id WHERE c.external_thread_id='performance-test'
                """);
        long ticket = jdbc.queryForObject("SELECT id FROM ticket WHERE ticket_code='PERF-1'", Long.class);
        for (String time : new String[]{"2025-01-31 17:00:00", "2025-02-01 08:00:00"}) {
            jdbc.update("""
                    INSERT INTO ticket_event(ticket_id,actor_id,action_type,field_name,new_value,created_at)
                    VALUES (?,?,'STATUS_CHANGE','status','RESOLVED',?)
                    """, ticket, agent, time);
        }
        jdbc.update("""
                INSERT INTO ticket_sla(ticket_id,policy_target_id,metric,target_seconds,warning_ratio,started_at,deadline_at)
                SELECT ?,id,'RESOLUTION',86400,0.8,'2025-01-31 08:00:00','2025-02-01 08:00:00'
                FROM sla_policy_target WHERE metric='RESOLUTION' LIMIT 1
                """, ticket);
        jdbc.update("INSERT INTO satisfaction_rating(ticket_id,score,submitted_at) VALUES (?,4,NOW())", ticket);
        Instant start = Instant.parse("2025-01-31T17:00:00Z");
        Instant tomorrow = start.plusSeconds(86400);
        Instant end = Instant.parse("2025-02-28T17:00:00Z");
        assertThat(repository.load(agent, start, tomorrow, start, end))
                .isEqualTo(new AgentPerformance(1, 1, 1, 1, 1, 4.0, List.of(new DailyResolutions(1, 1))));
        assertThat(repository.load(agent, start, tomorrow, Instant.parse("2024-12-31T17:00:00Z"), start))
                .isEqualTo(new AgentPerformance(1, 0, 0, 0, 0, null, List.of()));
        assertThat(repository.load(-1, start, tomorrow, start, end))
                .isEqualTo(new AgentPerformance(0, 0, 0, 0, 0, null, List.of()));
    }
}
