CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 262144000),
  storage_provider text NOT NULL DEFAULT 'r2',
  bucket_name text NOT NULL,
  object_key text NOT NULL UNIQUE,
  public_url text,
  uploaded_by uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'uploaded', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  uploaded_at timestamptz
);

CREATE INDEX IF NOT EXISTS documents_entity_idx ON documents (entity_type, entity_id, created_at DESC);
