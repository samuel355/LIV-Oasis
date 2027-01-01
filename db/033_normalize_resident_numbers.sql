UPDATE residents
SET resident_number = 'TMP-' || regexp_replace(resident_number, '^[A-Z]+-', '') || '-' || id
WHERE resident_number ~ '^(RES|DEMO)-[0-9]+$';

UPDATE residents
SET resident_number = 'RES' || lpad(
  split_part(resident_number, '-', 2)::int::text,
  4,
  '0'
)
WHERE resident_number ~ '^TMP-[0-9a-f-]+$';
