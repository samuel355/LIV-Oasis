CREATE TABLE IF NOT EXISTS staff_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  job_title text NOT NULL DEFAULT 'Support Worker',
  employment_status text NOT NULL DEFAULT 'active' CHECK (employment_status IN ('active', 'inactive', 'on_leave')),
  phone text,
  qualifications text,
  certification_expiry date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS staff_records_status_idx ON staff_records (employment_status);
CREATE UNIQUE INDEX IF NOT EXISTS facilities_name_unique_idx ON facilities (name);
