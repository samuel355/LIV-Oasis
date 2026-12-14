CREATE TABLE IF NOT EXISTS resident_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  period_type text NOT NULL DEFAULT 'custom' CHECK (period_type IN ('week', 'month', 'custom')),
  period_start date NOT NULL,
  period_end date NOT NULL,
  assessment_type text NOT NULL DEFAULT 'comprehensive',
  title text NOT NULL,
  overall_summary text NOT NULL DEFAULT '',
  strengths text NOT NULL DEFAULT '',
  health_wellbeing text NOT NULL DEFAULT '',
  daily_living text NOT NULL DEFAULT '',
  communication text NOT NULL DEFAULT '',
  behaviour_emotional text NOT NULL DEFAULT '',
  safety_risks text NOT NULL DEFAULT '',
  community_participation text NOT NULL DEFAULT '',
  progress_toward_goals text NOT NULL DEFAULT '',
  recommendations text NOT NULL DEFAULT '',
  next_review_date date,
  created_by uuid REFERENCES users(id),
  updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS resident_assessments_resident_idx
  ON resident_assessments (resident_id, period_start DESC);

CREATE TABLE IF NOT EXISTS community_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  title text NOT NULL,
  event_date date NOT NULL,
  category text NOT NULL DEFAULT 'community',
  location text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  participants text NOT NULL DEFAULT '',
  reflections text NOT NULL DEFAULT '',
  created_by uuid REFERENCES users(id),
  updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_events_institution_idx
  ON community_events (institution_id, event_date DESC);
