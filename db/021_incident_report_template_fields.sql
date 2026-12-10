ALTER TABLE incident_reports
  ADD COLUMN IF NOT EXISTS agency_program text,
  ADD COLUMN IF NOT EXISTS position_title text,
  ADD COLUMN IF NOT EXISTS witnesses text;
