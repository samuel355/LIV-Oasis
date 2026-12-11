CREATE TABLE IF NOT EXISTS progress_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  report_type text NOT NULL DEFAULT 'monthly_progress',
  reporting_month date NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  progress_and_achievements text NOT NULL DEFAULT '',
  goals_and_recommendations text NOT NULL DEFAULT '',
  assessment_findings text NOT NULL DEFAULT '',
  next_review_date date,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'final')),
  created_by uuid NOT NULL REFERENCES users(id),
  updated_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE behaviour_records
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS intensity text NOT NULL DEFAULT 'Moderate',
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS interventions text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS follow_up text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS additional_notes text NOT NULL DEFAULT '';

INSERT INTO permissions (name, description) VALUES
  ('progress_reports.view', 'View resident progress reports and assessments'),
  ('progress_reports.manage', 'Create and manage resident progress reports and assessments')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'institution_admin')
  AND p.name IN ('progress_reports.view', 'progress_reports.manage')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name = 'progress_reports.view'
WHERE r.name IN ('caregiver', 'staff', 'read_only')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS progress_reports_resident_month_idx
  ON progress_reports (resident_id, reporting_month DESC);
