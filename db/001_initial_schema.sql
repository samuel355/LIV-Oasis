CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text,
  phone text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  password_hash text NOT NULL,
  role_id uuid NOT NULL REFERENCES roles(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_facilities (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, facility_id)
);

CREATE TABLE IF NOT EXISTS residents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid REFERENCES facilities(id),
  resident_number text NOT NULL UNIQUE,
  full_name text NOT NULL,
  date_of_birth date,
  gender text,
  photograph_url text,
  admission_date date,
  discharge_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'away', 'discharged')),
  allergies text,
  dietary_requirements text,
  mobility_requirements text,
  communication_preferences text,
  support_needs text,
  created_by uuid REFERENCES users(id),
  updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS daily_care_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id),
  staff_user_id uuid NOT NULL REFERENCES users(id),
  facility_id uuid REFERENCES facilities(id),
  entry_date date NOT NULL DEFAULT current_date,
  entry_time time NOT NULL DEFAULT localtime,
  shift text NOT NULL DEFAULT 'custom',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  general_presentation text,
  mood text,
  physical_wellbeing text,
  personal_hygiene text,
  meals_nutrition text,
  fluid_intake text,
  activities text,
  community_outings text,
  social_interactions text,
  sleep_observations text,
  health_observations text,
  behavioural_observations text,
  support_provided text,
  support_outcome text,
  additional_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'general',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO roles (name, description) VALUES
  ('super_admin', 'Full system access'),
  ('administrator', 'Operational and resident management access'),
  ('supervisor', 'Documentation review and management access'),
  ('caregiver', 'Assigned resident care and operational records'),
  ('read_only', 'Authorized read-only access')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (name, description) VALUES
  ('dashboard.view', 'View dashboard'),
  ('residents.view', 'View residents'),
  ('residents.manage', 'Create and manage residents'),
  ('care_logs.create', 'Create daily care logs'),
  ('care_logs.manage', 'Edit and manage daily care logs'),
  ('users.manage', 'Manage user accounts'),
  ('facilities.manage', 'Manage facilities'),
  ('reports.view', 'View reports')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'dashboard.view', 'residents.view', 'residents.manage', 'care_logs.create',
  'care_logs.manage', 'reports.view', 'facilities.manage'
)
WHERE r.name = 'administrator'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'dashboard.view', 'residents.view', 'care_logs.create', 'care_logs.manage', 'reports.view'
)
WHERE r.name = 'supervisor'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'dashboard.view', 'residents.view', 'care_logs.create'
)
WHERE r.name = 'caregiver'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN (
  'dashboard.view', 'residents.view', 'reports.view'
)
WHERE r.name = 'read_only'
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS residents_facility_status_idx ON residents (facility_id, status);
CREATE INDEX IF NOT EXISTS care_logs_resident_date_idx ON daily_care_logs (resident_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS notifications_user_read_idx ON notifications (user_id, read_at);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC);
