-- ============================================================================
-- TOP-UP SEED (>= 50 RECORDS / TABLE) — MYSQL 8.0+ (NO LOOP, NO RECURSIVE CTE)
-- File: src/main/resources/db/seed/seed_topup_50_each.sql
-- ============================================================================

SET NAMES utf8mb4;
SET TIME_ZONE = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- Bảng số 1..120 (tạo bằng UNION ALL tĩnh, không vòng lặp / CTE đệ quy)
DROP TEMPORARY TABLE IF EXISTS tmp_n120;
CREATE TEMPORARY TABLE tmp_n120 (n INT PRIMARY KEY);
INSERT INTO tmp_n120 (n) VALUES
  (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),
  (21),(22),(23),(24),(25),(26),(27),(28),(29),(30),(31),(32),(33),(34),(35),(36),(37),(38),(39),(40),
  (41),(42),(43),(44),(45),(46),(47),(48),(49),(50),(51),(52),(53),(54),(55),(56),(57),(58),(59),(60),
  (61),(62),(63),(64),(65),(66),(67),(68),(69),(70),(71),(72),(73),(74),(75),(76),(77),(78),(79),(80),
  (81),(82),(83),(84),(85),(86),(87),(88),(89),(90),(91),(92),(93),(94),(95),(96),(97),(98),(99),(100),
  (101),(102),(103),(104),(105),(106),(107),(108),(109),(110),(111),(112),(113),(114),(115),(116),(117),(118),(119),(120);

-- 1. APP_USER (23 -> >= 83) & USER_ROLE
INSERT IGNORE INTO app_user (full_name, email, password_hash, phone, is_active, token_version)
SELECT
  CONCAT('Người dùng Topup #', LPAD(n, 3, '0')),
  CONCAT('topup.u', LPAD(n, 3, '0'), '@helpdesk.local'),
  CONCAT('$2a$10$topupSeedHash000000000000000000000000000000000000000', LPAD(n, 3, '0')),
  CONCAT('096', LPAD(4000000 + n, 7, '0')),
  TRUE, 0
FROM tmp_n120 WHERE n <= 60;

INSERT IGNORE INTO user_role (user_id, role_id)
SELECT u.id, r.id
FROM app_user u
JOIN role r ON r.code = CASE
  WHEN u.id % 10 = 0 THEN 'SUPERVISOR'
  WHEN u.id % 3 = 0  THEN 'AGENT'
  ELSE 'CUSTOMER'
END
WHERE u.email LIKE 'topup.u%@helpdesk.local';

-- 2. SUPPORT_TEAM (3 -> >= 53) & TEAM_MEMBER (11 -> >= 71)
INSERT IGNORE INTO support_team (code, name, supervisor_id, is_active)
SELECT
  CONCAT('TEAM_TOPUP_', LPAD(n, 3, '0')),
  CONCAT('Nhóm hỗ trợ mở rộng #', LPAD(n, 3, '0')),
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  TRUE
FROM tmp_n120 WHERE n <= 55;

INSERT IGNORE INTO team_member (team_id, user_id)
SELECT st.id, u.id
FROM support_team st
JOIN app_user u ON u.email LIKE 'topup.u%@helpdesk.local'
LIMIT 80;

-- 3. REFRESH_TOKEN (46 -> >= 96) & SHEDLOCK (1 -> >= 60)
INSERT IGNORE INTO refresh_token (user_id, token_hash, expires_at, revoked_at)
SELECT
  u.id,
  SHA2(CONCAT('rt-topup-', u.id, '-', n), 256),
  DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 14 DAY),
  CASE WHEN n % 4 = 0 THEN UTC_TIMESTAMP(6) ELSE NULL END
FROM tmp_n120
JOIN app_user u ON u.id = (SELECT id FROM app_user ORDER BY id LIMIT 1)
WHERE n <= 60;

INSERT IGNORE INTO shedlock (name, lock_until, locked_at, locked_by)
SELECT
  CONCAT('job_topup_', LPAD(n, 3, '0')),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 5 SECOND),
  DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 15 SECOND),
  'worker-topup-01'
FROM tmp_n120 WHERE n <= 60;

-- 4. CHANNEL_ACCOUNT (7 -> >= 57)
INSERT IGNORE INTO channel_account (channel_id, account_code, display_name, config_metadata, is_active)
SELECT
  (SELECT id FROM channel ORDER BY id LIMIT 1),
  CONCAT('ACC_TOPUP_', LPAD(n, 3, '0')),
  CONCAT('Kênh tiếp nhận mở rộng #', LPAD(n, 3, '0')),
  JSON_OBJECT('seed', 'topup', 'idx', n),
  TRUE
FROM tmp_n120 WHERE n <= 55;

-- 5. CUSTOMER (12 -> >= 72), CUSTOMER_IDENTITY (8 -> >= 68), CONVERSATION (10 -> >= 70)
INSERT IGNORE INTO customer (user_id, full_name, email, phone, is_verified)
SELECT
  u.id, u.full_name, u.email, u.phone, TRUE
FROM app_user u
WHERE u.email LIKE 'topup.u%@helpdesk.local'
LIMIT 60;

INSERT IGNORE INTO customer_identity (customer_id, channel_account_id, external_user_id, display_name)
SELECT
  c.id,
  (SELECT id FROM channel_account ORDER BY id LIMIT 1),
  CONCAT('ext_topup_', c.id),
  c.full_name
FROM customer c
LIMIT 70;

INSERT IGNORE INTO conversation (channel_account_id, customer_identity_id, external_thread_id, started_at)
SELECT
  ci.channel_account_id,
  ci.id,
  CONCAT('thread_topup_', ci.id),
  DATE_SUB(UTC_TIMESTAMP(6), INTERVAL ci.id MINUTE)
FROM customer_identity ci
LIMIT 75;

-- 6. TICKET (12 -> >= 92)
INSERT IGNORE INTO ticket (
  ticket_code, conversation_id, customer_id, parent_ticket_id, channel_id, category_id,
  team_id, assigned_agent_id, subject, description, status, priority,
  resolution_code, cancel_reason, resolved_at, closed_at, created_at, version
)
SELECT
  CONCAT('HD-2026-', LPAD(4000 + n, 4, '0')),
  conv.id,
  ci.customer_id,
  NULL,
  ca.channel_id,
  (SELECT id FROM category ORDER BY id LIMIT 1),
  (SELECT id FROM support_team ORDER BY id LIMIT 1),
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  CONCAT('Ticket topup #', n, ' - kiểm tra đối soát & SLA'),
  'Dữ liệu bổ sung để đạt tối thiểu 50 bản ghi mỗi bảng.',
  CASE n % 4 WHEN 0 THEN 'CLOSED' WHEN 1 THEN 'NEW' WHEN 2 THEN 'IN_PROGRESS' ELSE 'RESOLVED' END,
  CASE n % 4 WHEN 0 THEN 'LOW' WHEN 1 THEN 'URGENT' WHEN 2 THEN 'HIGH' ELSE 'NORMAL' END,
  CASE WHEN n % 4 IN (0, 3) THEN 'RESOLVED_TOPUP' ELSE NULL END,
  NULL,
  CASE WHEN n % 4 IN (0, 3) THEN DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 HOUR) ELSE NULL END,
  CASE WHEN n % 4 = 0 THEN UTC_TIMESTAMP(6) ELSE NULL END,
  DATE_SUB(UTC_TIMESTAMP(6), INTERVAL (n + 5) HOUR),
  1
FROM tmp_n120
JOIN conversation conv ON conv.id = (SELECT id FROM conversation ORDER BY id LIMIT 1)
JOIN customer_identity ci ON conv.customer_identity_id = ci.id
JOIN channel_account ca ON conv.channel_account_id = ca.id
WHERE n <= 85;

-- 7. TICKET_MESSAGE (25 -> >= 95), ATTACHMENT (0 -> >= 60), INBOUND/OUTBOX/TICKET_EVENT
INSERT IGNORE INTO ticket_message (
  conversation_id, ticket_id, sender_user_id, sender_type, direction, visibility,
  is_auto_ack, external_message_id, body, delivery_status, occurred_at
)
SELECT
  tk.conversation_id, tk.id, NULL, 'CUSTOMER', 'INBOUND', 'PUBLIC', FALSE,
  CONCAT('msg_topup_', tk.ticket_code),
  CONCAT('Nội dung tin nhắn topup cho ', tk.ticket_code),
  'DELIVERED', tk.created_at
FROM ticket tk
LIMIT 80;

INSERT IGNORE INTO attachment (message_id, file_name, mime_type, size_bytes, storage_key)
SELECT
  tm.id,
  CONCAT('topup_att_', tm.id, '.jpg'),
  'image/jpeg',
  180000 + (tm.id % 50000),
  CONCAT('s3://helpdesk-attachments/topup/', tm.id, '.jpg')
FROM ticket_message tm
LIMIT 65;

INSERT IGNORE INTO inbound_event (
  channel_account_id, external_event_id, idempotency_key, payload_hash,
  payload_redacted, process_status, ticket_id, message_id, received_at, processed_at
)
SELECT
  conv.channel_account_id,
  CONCAT('evt_topup_', tk.id),
  CONCAT('idem_topup_', tk.id),
  SHA2(CONCAT('evt-topup-', tk.id), 256),
  JSON_OBJECT('ticketId', tk.id, 'source', 'topup'),
  'PROCESSED', tk.id, NULL, tk.created_at, tk.created_at
FROM ticket tk
JOIN conversation conv ON tk.conversation_id = conv.id
LIMIT 65;

INSERT IGNORE INTO outbox_event (aggregate_type, aggregate_id, event_type, payload, publish_status, retry_count, published_at)
SELECT
  'TICKET', tk.id, 'TICKET_TOPUP_EVENT',
  JSON_OBJECT('ticketCode', tk.ticket_code),
  'PUBLISHED', 0, tk.created_at
FROM ticket tk
LIMIT 65;

INSERT IGNORE INTO ticket_event (ticket_id, actor_id, action_type, field_name, old_value, new_value, reason)
SELECT
  tk.id, tk.assigned_agent_id, 'TOPUP_AUDIT', 'status', NULL, tk.status, 'Seed topup'
FROM ticket tk
LIMIT 65;

-- 8. CLASSIFICATION_RESULT, ASSIGNMENT_HISTORY, TICKET_SLA, SLA_PAUSE, SLA_EVENT, ESCALATION_ACTION, NOTIFICATION
INSERT IGNORE INTO classification_result (ticket_id, suggested_category_id, confidence, model_version, outcome, failure_reason)
SELECT
  tk.id, tk.category_id, 0.8500, 'gemini-2.5-flash-classifier-v2', 'APPLIED', NULL
FROM ticket tk
LIMIT 65;

INSERT IGNORE INTO assignment_history (ticket_id, category_id, team_id, agent_id, assigned_by, assignment_source, reason)
SELECT
  tk.id, tk.category_id, tk.team_id, tk.assigned_agent_id, NULL, 'AUTO', 'Topup assign'
FROM ticket tk
WHERE tk.team_id IS NOT NULL AND tk.assigned_agent_id IS NOT NULL
LIMIT 65;

INSERT IGNORE INTO ticket_sla (
  ticket_id, policy_target_id, metric, target_seconds, warning_ratio,
  started_at, deadline_at, completed_at, tracking_status, breached_at
)
SELECT
  tk.id,
  (SELECT id FROM sla_policy_target ORDER BY id LIMIT 1),
  'RESOLUTION', 3600, 0.80,
  tk.created_at, DATE_ADD(tk.created_at, INTERVAL 3600 SECOND),
  NULL, 'RUNNING', NULL
FROM ticket tk
LIMIT 60;

INSERT IGNORE INTO sla_pause (ticket_sla_id, paused_at, resumed_at, reason)
SELECT
  ts.id,
  DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 2 HOUR),
  DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 HOUR),
  'WAITING_CUSTOMER'
FROM ticket_sla ts
LIMIT 60;

INSERT IGNORE INTO sla_event (ticket_sla_id, event_type)
SELECT ts.id, 'WARNING'
FROM ticket_sla ts
LIMIT 60;

INSERT IGNORE INTO escalation_action (sla_event_id, handled_by, action, note)
SELECT
  se.id,
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  'ESCALATE_TOPUP',
  'Bổ sung dữ liệu kiểm thử escalation'
FROM sla_event se
LIMIT 60;

INSERT IGNORE INTO notification (recipient_id, ticket_id, sla_event_id, assignment_history_id, customer_message_id, delivery_status, sent_at)
SELECT
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  tk.id, NULL, NULL, NULL, 'SENT', UTC_TIMESTAMP(6)
FROM ticket tk
LIMIT 60;

-- 9. KB_ARTICLE, KB_VERSION, KB_CHUNK, AI_RUN, AI_CITATION, AI_SUGGESTION_FEEDBACK, RAG_REQUEST, RAG_METRIC, SATISFACTION_RATING
INSERT IGNORE INTO kb_article (article_code, category_id, access_scope, allow_auto_reply, created_by)
SELECT
  CONCAT('KB-TOPUP-', LPAD(n, 4, '0')),
  (SELECT id FROM category ORDER BY id LIMIT 1),
  'PUBLIC', FALSE,
  (SELECT id FROM app_user ORDER BY id LIMIT 1)
FROM tmp_n120 WHERE n <= 60;

INSERT IGNORE INTO kb_version (article_id, version_number, title, summary, content, status, created_by, reviewed_by, review_note, published_at)
SELECT
  ka.id, 1,
  CONCAT('SOP Topup ', ka.article_code),
  'Tài liệu bổ sung đạt >= 50 bản ghi.',
  'Nội dung hướng dẫn xử lý phiếu hỗ trợ và đối soát đơn hàng.',
  'PUBLISHED', ka.created_by, ka.created_by, 'OK', UTC_TIMESTAMP(6)
FROM kb_article ka
LIMIT 60;

INSERT IGNORE INTO kb_chunk (version_id, chunk_index, heading, content, token_count, embedding_ref, is_active)
SELECT
  kv.id, 0, 'Tổng quan', kv.content, 30,
  CONCAT('emb_topup_', kv.id), TRUE
FROM kb_version kv
LIMIT 60;

INSERT IGNORE INTO ai_run (ticket_id, requested_by, task_type, model_name, prompt_version, query_text, answer_text, confidence, outcome, fallback_reason, latency_ms)
SELECT
  tk.id, tk.assigned_agent_id, 'RAG_SUGGESTION', 'gemini:gemini-2.5-flash', 'rag-v3',
  tk.subject, CONCAT('Gợi ý topup cho ', tk.ticket_code), 0.8600, 'SUGGESTED', NULL, 540
FROM ticket tk
LIMIT 60;

INSERT IGNORE INTO ai_citation (ai_run_id, kb_chunk_id, kb_version_id, relevance_score, citation_order, quoted_text, intent_ids)
SELECT
  ar.id, kc.id, kc.version_id, 0.8800, 1, 'Nội dung hướng dẫn xử lý', JSON_ARRAY('TOPUP')
FROM ai_run ar
JOIN kb_chunk kc ON kc.id = (SELECT id FROM kb_chunk ORDER BY id LIMIT 1)
LIMIT 60;

INSERT IGNORE INTO ai_suggestion_feedback (ai_run_id, agent_id, decision, note)
SELECT
  ar.id,
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  'ACCEPTED_AS_IS', 'Topup feedback'
FROM ai_run ar
LIMIT 60;

INSERT IGNORE INTO rag_request (actor_id, request_key, input_hash, stage1_claimed, stage2_claimed, ai_run_id, model_name, reason_code, latency_ms, stage_metadata, evidence_fingerprint, completed_at)
SELECT
  (SELECT id FROM app_user ORDER BY id LIMIT 1),
  CONCAT('req-topup-', ar.id),
  SHA2(CONCAT('req-topup-', ar.id), 256),
  TRUE, TRUE, ar.id, 'gemini:gemini-2.5-flash', 'OK', 540,
  JSON_OBJECT('stage1', 'PASS', 'stage2', 'PASS'),
  SHA2(CONCAT('ev-topup-', ar.id), 256),
  UTC_TIMESTAMP(6)
FROM ai_run ar
LIMIT 60;

INSERT IGNORE INTO rag_metric (audience, decision, reason_code, latency_ms, citations, stages)
SELECT
  'AGENT', 'SUGGESTED', 'OK', 500 + n, 1,
  JSON_OBJECT('model1', JSON_OBJECT('provider', 'gemini', 'model', 'gemini-2.5-flash', 'inputTokens', 250, 'outputTokens', 90))
FROM tmp_n120 WHERE n <= 60;

INSERT IGNORE INTO satisfaction_rating (ticket_id, customer_id, score, comment, submitted_at)
SELECT
  tk.id, tk.customer_id, 5, 'Đánh giá bổ sung topup', UTC_TIMESTAMP(6)
FROM ticket tk
LIMIT 60;

-- 10. STOREFRONT: CART, CART_ITEM, COMMENT, GUEST_CART, CHAT_STREAM, CHAT_TURN, PURCHASE_HISTORY, SHIPPING_ADDRESS
INSERT IGNORE INTO store_cart (user_id, version)
SELECT u.id, 0
FROM app_user u
WHERE u.email LIKE 'topup.u%@helpdesk.local'
LIMIT 60;

INSERT IGNORE INTO store_cart_item (user_id, product_id, quantity)
SELECT
  sc.user_id,
  (SELECT id FROM store_product ORDER BY id LIMIT 1),
  1
FROM store_cart sc
LIMIT 60;

INSERT IGNORE INTO store_product_comment (product_id, user_id, guest_hash, body)
SELECT
  (SELECT id FROM store_product ORDER BY id LIMIT 1),
  u.id, NULL,
  CONCAT('Bình luận sản phẩm topup #', u.id)
FROM app_user u
WHERE u.email LIKE 'topup.u%@helpdesk.local'
LIMIT 60;

INSERT IGNORE INTO store_guest_cart (guest_hash, version, items, expires_at)
SELECT
  UNHEX(SHA2(CONCAT('guest-topup-', n), 256)),
  0,
  JSON_ARRAY(JSON_OBJECT('productId', 'topup-item', 'quantity', 1)),
  DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 7 DAY)
FROM tmp_n120 WHERE n <= 60;

INSERT IGNORE INTO store_chat_stream (owner_key, last_turn)
SELECT
  CONCAT('user:topup_', LPAD(n, 3, '0')), 1
FROM tmp_n120 WHERE n <= 60;

INSERT IGNORE INTO store_chat_turn (owner_key, conversation_id, request_id, question, answer, product_id, outcome, citations, ticket_id, sent_ms, ended_ms, ai_rating)
SELECT
  scs.owner_key,
  UUID(), UUID(),
  'Câu hỏi topup?', 'Trả lời topup.',
  (SELECT id FROM store_product ORDER BY id LIMIT 1),
  'ANSWERED', '[]', NULL,
  1766585520000, 1766585521000, 5
FROM store_chat_stream scs
WHERE scs.owner_key LIKE 'user:topup_%'
LIMIT 60;

INSERT IGNORE INTO purchase_history (customer_id, order_code, purchased_at, product_summary, total_vnd)
SELECT
  c.id,
  CONCAT('ORD-TOPUP-', LPAD(c.id, 6, '0')),
  DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL 2 DAY),
  '1x Đơn hàng bổ sung topup',
  15990000
FROM customer c
LIMIT 60;

INSERT IGNORE INTO shipping_address (user_id, recipient, phone, province, ward, street)
SELECT
  u.id, u.full_name, u.phone,
  'Hà Nội', 'Phường Láng Hạ', CONCAT(u.id, ' Đường Láng')
FROM app_user u
WHERE u.email LIKE 'topup.u%@helpdesk.local'
LIMIT 60;

DROP TEMPORARY TABLE IF EXISTS tmp_n120;
SET FOREIGN_KEY_CHECKS = 1;