UPDATE institutions
SET name = 'LIV Oasis',
    legal_name = 'Oasis Care Services',
    updated_at = now()
WHERE slug = 'liv-oasis';

UPDATE policies_procedures
SET title = 'OCS Operations, Finance and Governance',
    category = 'OCS Operations, Finance and Governance',
    summary = replace(summary, 'OLHS', 'OCS'),
    content = replace(content, 'OLHS', 'OCS'),
    updated_at = now()
WHERE title = 'OLHS Operations, Finance and Governance';
