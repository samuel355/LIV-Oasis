CREATE TABLE IF NOT EXISTS resident_care_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  title text NOT NULL,
  plan_type text NOT NULL DEFAULT 'support',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  effective_from date NOT NULL DEFAULT current_date,
  review_date date,
  goals text NOT NULL DEFAULT '',
  support_strategies text NOT NULL DEFAULT '',
  risk_considerations text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES users(id),
  updated_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'supporting_record',
  ADD COLUMN IF NOT EXISTS expires_on date;

INSERT INTO permissions (name, description) VALUES
  ('care_plans.view', 'View resident care plans'),
  ('care_plans.manage', 'Create and manage resident care plans')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'institution_admin')
  AND p.name IN ('care_plans.view', 'care_plans.manage')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r JOIN permissions p ON p.name = 'care_plans.view'
WHERE r.name IN ('caregiver', 'staff', 'read_only')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS resident_care_plans_resident_idx
  ON resident_care_plans (resident_id, status, review_date);
