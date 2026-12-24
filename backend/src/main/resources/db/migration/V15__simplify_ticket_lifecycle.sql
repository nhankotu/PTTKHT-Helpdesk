-- Preserve the elapsed pause credit on existing tickets before retiring the wait state.
SET @cutover = UTC_TIMESTAMP(6);
UPDATE ticket_sla s
LEFT JOIN sla_pause p ON p.ticket_sla_id = s.id AND p.resumed_at IS NULL
SET s.deadline_at = TIMESTAMPADD(SECOND,
        GREATEST(0, TIMESTAMPDIFF(SECOND, COALESCE(p.paused_at, @cutover), @cutover)), s.deadline_at),
    s.tracking_status = 'RUNNING'
WHERE s.tracking_status = 'PAUSED';

INSERT INTO ticket_event (ticket_id, action_type, field_name, old_value, new_value, reason, created_at)
SELECT id, 'STATUS_CHANGE', 'status', status,
       IF(assigned_agent_id IS NULL, 'NEW', 'IN_PROGRESS'),
       'Chuẩn hóa trạng thái theo người phụ trách', @cutover
FROM ticket
WHERE status IN ('WAITING_CUSTOMER', 'ASSIGNED')
   OR (status = 'NEW' AND assigned_agent_id IS NOT NULL)
   OR (status = 'IN_PROGRESS' AND assigned_agent_id IS NULL);

UPDATE ticket
SET status = IF(assigned_agent_id IS NULL, 'NEW', 'IN_PROGRESS'), version = version + 1
WHERE status IN ('WAITING_CUSTOMER', 'ASSIGNED')
   OR (status = 'NEW' AND assigned_agent_id IS NOT NULL)
   OR (status = 'IN_PROGRESS' AND assigned_agent_id IS NULL);

-- Ticket events preserve past transitions. Keep the separate resolved-to-reopened intervals.
DELETE FROM sla_pause WHERE reason = 'WAITING_CUSTOMER';

ALTER TABLE ticket DROP CHECK chk_ticket_status,
    ADD CONSTRAINT chk_ticket_lifecycle CHECK (
        status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')
    );
ALTER TABLE ticket_sla DROP CHECK chk_ticket_sla_pause_only_res,
    DROP CHECK chk_ticket_sla_status,
    ADD CONSTRAINT chk_ticket_sla_tracking CHECK (tracking_status IN ('RUNNING', 'COMPLETED', 'CANCELLED'));
ALTER TABLE sla_pause DROP CHECK chk_sla_pause_reason,
    ADD CONSTRAINT chk_sla_reopen_reason CHECK (reason = 'RESOLVED_UNTIL_REOPEN');
