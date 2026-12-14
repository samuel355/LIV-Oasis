ALTER TABLE policies_procedures
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES institutions(id) ON DELETE CASCADE;

UPDATE policies_procedures
SET institution_id = (SELECT id FROM institutions WHERE slug = 'liv-oasis')
WHERE institution_id IS NULL;

ALTER TABLE policies_procedures
  ALTER COLUMN institution_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS policies_procedures_institution_idx
  ON policies_procedures (institution_id, is_published, display_order, title);
