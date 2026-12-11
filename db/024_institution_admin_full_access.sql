-- Institution administrators receive the same operational feature set as
-- platform administrators, while resident scoping remains tenant-bound.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.name = 'institution_admin'
  AND p.name IN (
    'dashboard.view',
    'residents.view', 'residents.manage',
    'care_logs.create', 'care_logs.manage',
    'reports.view', 'reports.export',
    'health.view', 'health.manage',
    'medications.view', 'medications.manage', 'medications.administer',
    'incidents.view', 'incidents.manage',
    'assignments.view', 'assignments.manage',
    'handovers.view', 'handovers.create', 'handovers.manage',
    'operations.view', 'operations.manage',
    'inventory.view', 'inventory.manage',
    'policies.view', 'policies.manage',
    'behaviour.view', 'behaviour.manage',
    'care_plans.view', 'care_plans.manage',
    'progress_reports.view', 'progress_reports.manage',
    'institutions.view', 'institutions.manage', 'institution_users.manage'
  )
ON CONFLICT DO NOTHING;
