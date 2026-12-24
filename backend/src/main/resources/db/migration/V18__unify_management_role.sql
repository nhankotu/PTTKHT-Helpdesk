-- Keep existing identities and audit references. Invalidate tokens with retired authorities.
UPDATE app_user u JOIN user_role ur ON ur.user_id=u.id JOIN role r ON r.id=ur.role_id
SET u.token_version=u.token_version+1 WHERE r.code='ADMIN';

INSERT INTO user_role(user_id, role_id, assigned_at)
SELECT ur.user_id, manager.id, ur.assigned_at
FROM user_role ur JOIN role old_role ON old_role.id=ur.role_id
JOIN role manager ON manager.code='SUPERVISOR'
LEFT JOIN user_role existing ON existing.user_id=ur.user_id AND existing.role_id=manager.id
WHERE old_role.code='ADMIN' AND existing.user_id IS NULL;

DELETE ur FROM user_role ur JOIN role r ON r.id=ur.role_id WHERE r.code='ADMIN';
DELETE FROM role WHERE code='ADMIN';
UPDATE role SET name='Quản lý' WHERE code='SUPERVISOR';
ALTER TABLE role DROP CHECK chk_role_code,
    ADD CONSTRAINT chk_role_business CHECK (code IN ('CUSTOMER', 'AGENT', 'SUPERVISOR'));
