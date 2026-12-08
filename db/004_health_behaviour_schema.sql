CREATE TABLE IF NOT EXISTS health_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id),
  record_type text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  symptoms text,
  observations text NOT NULL,
  treatment_recommendations text,
  follow_up_required boolean NOT NULL DEFAULT false,
  follow_up_date date,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id),
  appointment_type text NOT NULL,
  appointment_at timestamptz NOT NULL,
  provider_name text NOT NULL,
  location text,
  notes text,
  follow_up_required boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS behaviour_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id),
  observed_at timestamptz NOT NULL,
  antecedent text,
  behaviour text NOT NULL,
  environmental_circumstances text,
  staff_response text,
  intervention_used text,
  resident_response text,
  outcome text,
  follow_up_recommendations text,
  recorded_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO permissions (name, description) VALUES
  ('health.view', 'View health and appointment records'),
  ('health.manage', 'Manage health and appointment records'),
  ('behaviour.view', 'View behaviour records'),
  ('behaviour.manage', 'Manage behaviour records')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'health.view', 'health.manage', 'behaviour.view', 'behaviour.manage'
) WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'caregiver')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS health_resident_time_idx ON health_records (resident_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS appointments_time_idx ON appointments (appointment_at, status);
CREATE INDEX IF NOT EXISTS behaviour_resident_time_idx ON behaviour_records (resident_id, observed_at DESC);
