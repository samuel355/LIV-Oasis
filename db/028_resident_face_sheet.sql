ALTER TABLE residents
  ADD COLUMN IF NOT EXISTS pronouns text,
  ADD COLUMN IF NOT EXISTS car_seat_type text,
  ADD COLUMN IF NOT EXISTS medications_summary text,
  ADD COLUMN IF NOT EXISTS pharmacy_name text,
  ADD COLUMN IF NOT EXISTS pharmacy_contact text,
  ADD COLUMN IF NOT EXISTS meal_plan text,
  ADD COLUMN IF NOT EXISTS sleeping_habits text,
  ADD COLUMN IF NOT EXISTS toileting_support text,
  ADD COLUMN IF NOT EXISTS school_name text,
  ADD COLUMN IF NOT EXISTS school_grade text;
