CREATE TABLE IF NOT EXISTS institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  legal_name text,
  phone text,
  email text,
  address text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  subscription_plan text NOT NULL DEFAULT 'annual',
  subscription_status text NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('trial', 'active', 'past_due', 'cancelled', 'expired')),
  subscription_starts_on date,
  subscription_ends_on date,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS institution_users (
  institution_id uuid NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (institution_id, user_id)
);

ALTER TABLE facilities ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES institutions(id);

INSERT INTO institutions (name, slug, legal_name, status, subscription_plan, subscription_status)
VALUES ('LIV Oasis', 'liv-oasis', 'LIV Oasis', 'active', 'internal', 'active')
ON CONFLICT (slug) DO NOTHING;

UPDATE facilities
SET institution_id = (SELECT id FROM institutions WHERE slug = 'liv-oasis')
WHERE institution_id IS NULL;

INSERT INTO institution_users (institution_id, user_id)
SELECT i.id, u.id
FROM institutions i
CROSS JOIN users u
WHERE i.slug = 'liv-oasis'
ON CONFLICT DO NOTHING;

INSERT INTO roles (name, description)
VALUES ('institution_admin', 'Institution-level administrator for one tenant')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (name, description) VALUES
  ('institutions.view', 'View the current institution profile'),
  ('institutions.manage', 'Manage institution settings and subscription'),
  ('institution_users.manage', 'Manage users within the institution')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.name = 'institution_admin'
  AND p.name IN (
    'dashboard.view', 'residents.view', 'residents.manage',
    'care_logs.create', 'care_logs.manage', 'reports.view',
    'institutions.view', 'institutions.manage', 'institution_users.manage',
    'policies.view', 'policies.manage', 'medications.view',
    'medications.administer', 'incidents.view', 'incidents.manage'
  )
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS institutions_status_idx ON institutions (status, name);
CREATE INDEX IF NOT EXISTS institution_users_user_idx ON institution_users (user_id, status);
CREATE INDEX IF NOT EXISTS facilities_institution_idx ON facilities (institution_id, status);
