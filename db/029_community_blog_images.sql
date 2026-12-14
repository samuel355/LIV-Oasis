ALTER TABLE community_events
  ADD COLUMN IF NOT EXISTS cover_image_key text,
  ADD COLUMN IF NOT EXISTS cover_image_url text;
