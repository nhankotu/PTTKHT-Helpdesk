ALTER TABLE notification
    DROP CHECK chk_notif_exactly_one_source,
    ADD COLUMN customer_message_id BIGINT NULL,
    ADD CONSTRAINT fk_notif_customer_message FOREIGN KEY (customer_message_id) REFERENCES ticket_message(id),
    ADD UNIQUE KEY uq_notif_message_recipient (customer_message_id, recipient_id),
    ADD CONSTRAINT chk_notif_single_source CHECK (
        (sla_event_id IS NOT NULL) + (assignment_history_id IS NOT NULL)
        + (customer_message_id IS NOT NULL) = 1
    );
