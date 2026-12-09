CREATE TABLE IF NOT EXISTS policies_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  summary text,
  content text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS policies_procedures_order_idx
  ON policies_procedures (is_published, display_order, title);

CREATE UNIQUE INDEX IF NOT EXISTS medication_admin_slot_idx
  ON medication_administration (medication_id, resident_id, scheduled_time);

INSERT INTO permissions (name, description) VALUES
  ('policies.view', 'View policies and procedures'),
  ('policies.manage', 'Create and manage policies and procedures'),
  ('medications.administer', 'Record medication administration outcomes')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name IN ('policies.view', 'policies.manage')
WHERE r.name IN ('super_admin', 'administrator')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name = 'policies.view'
WHERE r.name IN ('supervisor', 'caregiver', 'staff', 'read_only')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name = 'medications.administer'
WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'caregiver', 'staff')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.name = 'medications.view'
WHERE r.name IN ('staff')
ON CONFLICT DO NOTHING;

DELETE FROM role_permissions
WHERE role_id IN (SELECT id FROM roles WHERE name IN ('caregiver', 'staff'))
  AND permission_id = (SELECT id FROM permissions WHERE name = 'medications.manage');

UPDATE medications
SET scheduled_times = NULL
WHERE scheduled_times = '';
