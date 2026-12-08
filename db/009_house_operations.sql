CREATE TABLE IF NOT EXISTS cleaning_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  area text NOT NULL,
  checklist_date date NOT NULL DEFAULT current_date,
  completed_by uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed')),
  notes text,
  completed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  issue text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  reported_by uuid NOT NULL REFERENCES users(id),
  assigned_to uuid REFERENCES users(id),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  reported_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

INSERT INTO permissions (name, description) VALUES
  ('operations.view', 'View house operations'),
  ('operations.manage', 'Manage house operations')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN ('operations.view', 'operations.manage')
WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'caregiver')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS cleaning_facility_date_idx ON cleaning_checklists (facility_id, checklist_date DESC);
CREATE INDEX IF NOT EXISTS maintenance_status_priority_idx ON maintenance_requests (status, priority);
