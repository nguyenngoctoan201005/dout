--liquibase formatted sql

--changeset system:auth-service-v1.0.1-align-roles-and-phone
ALTER TABLE users ALTER COLUMN phone_number TYPE VARCHAR(15);

INSERT INTO roles (id, role_name)
VALUES (4, 'MANAGER')
ON CONFLICT (role_name) DO NOTHING;
