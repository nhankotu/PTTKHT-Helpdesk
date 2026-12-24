ALTER TABLE role DROP CHECK chk_role_business,
    ADD CONSTRAINT chk_role_business_scope CHECK (code IN ('CUSTOMER','AGENT','SUPERVISOR','DEPARTMENT_SUPERVISOR'));
INSERT INTO role(code, name) VALUES ('DEPARTMENT_SUPERVISOR', 'Trưởng phòng');
