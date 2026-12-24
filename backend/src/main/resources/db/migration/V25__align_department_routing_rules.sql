-- Align active routing rules to the 3 specialized departments when present.
-- Safe no-op on databases where the specialized teams have not been seeded yet.

UPDATE routing_rule r
JOIN category c ON c.id = r.category_id
JOIN support_team t ON t.code = 'SUPPORT_ORDER' AND t.is_active = TRUE
SET r.team_id = t.id
WHERE r.is_active = TRUE
  AND c.code IN ('ORDER', 'PAYMENT');

UPDATE routing_rule r
JOIN category c ON c.id = r.category_id
JOIN support_team t ON t.code = 'SUPPORT_TECH' AND t.is_active = TRUE
SET r.team_id = t.id
WHERE r.is_active = TRUE
  AND c.code = 'TECHNICAL';

UPDATE routing_rule r
JOIN category c ON c.id = r.category_id
JOIN support_team t ON t.code = 'SUPPORT_GENERAL' AND t.is_active = TRUE
SET r.team_id = t.id
WHERE r.is_active = TRUE
  AND c.code IN ('ACCOUNT', 'OTHER');

UPDATE routing_rule r
JOIN category c ON c.id = r.category_id
SET r.auto_assign_enabled = FALSE
WHERE r.is_active = TRUE
  AND c.code = 'OTHER';
