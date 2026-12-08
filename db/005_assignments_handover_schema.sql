CREATE TABLE IF NOT EXISTS resident_staff_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  staff_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES users(id),
  start_date date NOT NULL DEFAULT current_date,
  end_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS active_resident_staff_assignment_idx
  ON resident_staff_assignments (resident_id, staff_user_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS shift_handover_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid REFERENCES facilities(id),
  shift_date date NOT NULL DEFAULT current_date,
  shift_type text NOT NULL CHECK (shift_type IN ('morning', 'afternoon', 'night', 'custom')),
  outgoing_staff_id uuid NOT NULL REFERENCES users(id),
  incoming_staff_id uuid REFERENCES users(id),
  residents_attention text,
  health_concerns text,
  medication_concerns text,
  behavioural_concerns text,
  upcoming_appointments text,
  outstanding_tasks text,
  incidents_follow_up text,
  general_instructions text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  acknowledged_at timestamptz
);

INSERT INTO permissions (name, description) VALUES
  ('assignments.view', 'View resident staff assignments'),
  ('assignments.manage', 'Assign residents to staff'),
  ('handovers.view', 'View shift handover notes'),
  ('handovers.create', 'Create shift handover notes'),
  ('handovers.manage', 'Acknowledge and manage handover notes')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'assignments.view', 'assignments.manage', 'handovers.view', 'handovers.create', 'handovers.manage'
) WHERE r.name IN ('super_admin', 'supervisor')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'assignments.view', 'handovers.view', 'handovers.create'
) WHERE r.name IN ('administrator', 'caregiver')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS assignments_staff_status_idx
  ON resident_staff_assignments (staff_user_id, status);
CREATE INDEX IF NOT EXISTS handover_date_status_idx
  ON shift_handover_notes (shift_date DESC, status);
