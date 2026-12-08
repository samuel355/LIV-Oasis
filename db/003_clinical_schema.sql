CREATE TABLE IF NOT EXISTS medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id),
  medication_name text NOT NULL,
  prescribed_dose text NOT NULL,
  route text NOT NULL DEFAULT 'oral',
  frequency text NOT NULL,
  scheduled_times text,
  start_date date,
  end_date date,
  prescribing_professional text,
  special_instructions text,
  known_allergies text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS medication_administration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id uuid NOT NULL REFERENCES medications(id),
  resident_id uuid NOT NULL REFERENCES residents(id),
  staff_user_id uuid NOT NULL REFERENCES users(id),
  scheduled_time timestamptz NOT NULL,
  actual_time timestamptz,
  status text NOT NULL CHECK (status IN ('administered', 'refused', 'withheld', 'missed', 'unavailable', 'not_applicable')),
  refusal_reason text,
  prn_reason text,
  outcome_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incident_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_reference text NOT NULL UNIQUE,
  resident_id uuid REFERENCES residents(id),
  facility_id uuid REFERENCES facilities(id),
  occurred_at timestamptz NOT NULL,
  location text,
  category text NOT NULL,
  description text NOT NULL,
  events_leading_up text,
  immediate_actions text,
  medical_intervention text,
  people_notified text,
  outcome text,
  follow_up_actions text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'follow_up_required', 'resolved', 'closed')),
  reporting_user_id uuid NOT NULL REFERENCES users(id),
  supervisor_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO permissions (name, description) VALUES
  ('medications.view', 'View medication records'),
  ('medications.manage', 'Manage medication records'),
  ('incidents.view', 'View incident reports'),
  ('incidents.manage', 'Create and manage incident reports')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'medications.view', 'medications.manage', 'incidents.view', 'incidents.manage'
) WHERE r.name IN ('super_admin', 'administrator')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'medications.view', 'medications.manage', 'incidents.view', 'incidents.manage'
) WHERE r.name IN ('supervisor', 'caregiver')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS medication_resident_idx ON medications (resident_id, status);
CREATE INDEX IF NOT EXISTS mar_resident_time_idx ON medication_administration (resident_id, scheduled_time DESC);
CREATE INDEX IF NOT EXISTS incident_facility_time_idx ON incident_reports (facility_id, occurred_at DESC);
