ALTER TABLE incident_reports
  ADD COLUMN IF NOT EXISTS incident_types text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS other_incident_type text,
  ADD COLUMN IF NOT EXISTS contacted_parties text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS worker_name text,
  ADD COLUMN IF NOT EXISTS worker_signature text,
  ADD COLUMN IF NOT EXISTS worker_signature_date date,
  ADD COLUMN IF NOT EXISTS supervisor_name text,
  ADD COLUMN IF NOT EXISTS supervisor_signature text,
  ADD COLUMN IF NOT EXISTS supervisor_signature_date date,
  ADD COLUMN IF NOT EXISTS recommendations text,
  ADD COLUMN IF NOT EXISTS policy_recommendations text;
