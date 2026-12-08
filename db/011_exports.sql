INSERT INTO permissions (name, description) VALUES
  ('reports.export', 'Export authorized notes and incident reports')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name = 'reports.export'
WHERE r.name IN ('super_admin', 'administrator', 'supervisor')
ON CONFLICT DO NOTHING;
