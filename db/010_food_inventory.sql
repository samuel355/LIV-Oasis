CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id),
  item_name text NOT NULL,
  category text NOT NULL DEFAULT 'food',
  quantity numeric(10,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit text NOT NULL DEFAULT 'item',
  expiry_date date,
  storage_location text,
  dietary_notes text,
  status text NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock', 'low_stock', 'expired', 'out_of_stock')),
  recorded_by uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inventory_facility_expiry_idx ON inventory_items (facility_id, expiry_date);

INSERT INTO permissions (name, description) VALUES
  ('inventory.view', 'View food inventory'),
  ('inventory.manage', 'Manage food inventory')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.name IN ('inventory.view', 'inventory.manage')
WHERE r.name IN ('super_admin', 'administrator', 'supervisor', 'caregiver')
ON CONFLICT DO NOTHING;
