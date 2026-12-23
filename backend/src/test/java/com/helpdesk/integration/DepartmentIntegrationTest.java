package com.helpdesk.integration;

import com.helpdesk.common.security.HelpdeskUserPrincipal;
import com.helpdesk.modules.reporting.controller.DepartmentController;
import com.helpdesk.modules.identity.service.AdminPlatformService;
import com.helpdesk.modules.identity.entity.RoleCode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class DepartmentIntegrationTest extends AbstractMySqlIntegrationTest {
    @Autowired DepartmentController controller;
    @Autowired JdbcTemplate jdbc;
    @Autowired AdminPlatformService admin;
    @Autowired jakarta.persistence.EntityManager entityManager;

    @Transactional
    @Test void adminRosterShowsOnlyAgentsInTheRequestedDepartment() {
        long id = jdbc.queryForObject("SELECT id FROM app_user WHERE email='supervisor@helpdesk.local'", Long.class);
        long team = jdbc.queryForObject("SELECT id FROM support_team WHERE code='SUPPORT_GENERAL'", Long.class);
        var manager = new HelpdeskUserPrincipal(id, "supervisor@helpdesk.local", Set.of("SUPERVISOR"), Set.of(), null);
        assertThat(admin.listUsers(manager, RoleCode.AGENT, team, null))
                .extracting(user -> user.email()).contains("agent.an@helpdesk.local")
                .doesNotContain("supervisor@helpdesk.local", "lead@helpdesk.local");
        jdbc.update("UPDATE support_team SET is_active=false WHERE id=?", team);
        entityManager.clear(); // Reload the team after the direct JDBC update.
        assertThat(admin.listUsers(manager, RoleCode.AGENT, team, null))
                .extracting(user -> user.email()).contains("agent.an@helpdesk.local");
        assertThat(admin.listUsers(manager, RoleCode.AGENT, null, null))
                .allMatch(user -> !user.teamIds().contains(team));
        assertThat(admin.listUsers(manager, RoleCode.AGENT, -1L, null)).isEmpty();
    }

    @Transactional
    @Test void supervisorChangeTakesEffectWithoutRelogin() {
        long lead = jdbc.queryForObject("SELECT id FROM app_user WHERE email='lead@helpdesk.local'", Long.class);
        var principal = new HelpdeskUserPrincipal(lead, "lead@helpdesk.local",
                Set.of("DEPARTMENT_SUPERVISOR"), Set.of(), null);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
        try {
            var employee = controller.employees().get(0);
            jdbc.update("""
                    INSERT INTO conversation(channel_account_id, external_thread_id)
                    SELECT id, 'department-test' FROM channel_account LIMIT 1
                    """);
            jdbc.update("""
                    INSERT INTO ticket(ticket_code, conversation_id, channel_id, subject, team_id, assigned_agent_id)
                    SELECT 'DEPT-1', c.id, a.channel_id, 'Scoped', ?, ? FROM conversation c
                    JOIN channel_account a ON c.channel_account_id=a.id WHERE c.external_thread_id='department-test'
                    """, employee.teamId(), employee.agentId());
            assertThat(controller.employees().get(0).open()).isEqualTo(employee.open() + 1);
            assertThat(controller.tickets(employee.teamId(), employee.agentId(), 0))
                    .extracting(DepartmentController.AssignedTicket::code).contains("DEPT-1");
            var filter = DepartmentController.WorkloadFilter.ALL;
            var workload = controller.workload(filter, 0);
            assertThat(workload.tickets()).extracting(DepartmentController.OpenDepartmentTicket::code).contains("DEPT-1");
            assertThat(controller.workload(DepartmentController.WorkloadFilter.WAITING, 0).tickets())
                    .extracting(DepartmentController.OpenDepartmentTicket::code).doesNotContain("DEPT-1");
            for (int i = 0; i < 2; i++) {
                jdbc.update("""
                        INSERT INTO ticket_event(ticket_id,actor_id,action_type,field_name,new_value,created_at)
                        SELECT id, ?, 'STATUS_CHANGE','status','RESOLVED','2026-11-30 17:00:00'
                        FROM ticket WHERE ticket_code='DEPT-1'
                        """, employee.agentId());
            }
            var month = java.time.YearMonth.of(2026, 12);
            assertThat(controller.performance(month).get(0).resolved()).isEqualTo(1);
            assertThat(controller.performance(month.minusMonths(1)).get(0).resolved()).isZero();
            jdbc.update("UPDATE support_team SET supervisor_id=(SELECT id FROM app_user WHERE email='supervisor@helpdesk.local') WHERE id=?", employee.teamId());
            assertThat(controller.employees()).isEmpty();
            assertThat(controller.workload(filter, 0).total()).isZero();
            assertThat(controller.performance(month)).isEmpty();
            assertThat(controller.tickets(employee.teamId(), employee.agentId(), 0)).isEmpty();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
