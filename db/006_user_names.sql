ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name text;

UPDATE users
SET first_name = COALESCE(NULLIF(first_name, ''), split_part(full_name, ' ', 1)),
    last_name = COALESCE(NULLIF(last_name, ''), NULLIF(substr(full_name, length(split_part(full_name, ' ', 1)) + 2), ''))
WHERE first_name IS NULL OR last_name IS NULL;

CREATE INDEX IF NOT EXISTS users_name_idx ON users (last_name, first_name);
