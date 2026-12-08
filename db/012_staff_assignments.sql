INSERT INTO roles (name, description)
SELECT 'staff', 'Assigned resident care and operational records'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'staff');

INSERT INTO role_permissions (role_id, permission_id)
SELECT staff.id, rp.permission_id
FROM role_permissions rp
JOIN roles caregiver ON caregiver.id = rp.role_id AND caregiver.name = 'caregiver'
JOIN roles staff ON staff.name = 'staff'
ON CONFLICT DO NOTHING;

DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE name = 'caregiver');

UPDATE users
SET role_id = (SELECT id FROM roles WHERE name = 'staff')
WHERE role_id = (SELECT id FROM roles WHERE name = 'caregiver');

DELETE FROM roles WHERE name = 'caregiver';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN ('dashboard.view', 'residents.view', 'care_logs.create')
WHERE r.name = 'staff'
ON CONFLICT DO NOTHING;
