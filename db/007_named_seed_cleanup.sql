UPDATE facilities
SET name = 'Maplewood House 4', address = '4 Maplewood Lane'
WHERE name = 'Oasis Demo House';

UPDATE residents SET resident_number = 'RES-108', full_name = 'Elena Rostova'
WHERE resident_number = 'DEMO-001';
UPDATE residents SET resident_number = 'RES-109', full_name = 'Arthur Henderson'
WHERE resident_number = 'DEMO-002';
UPDATE residents SET resident_number = 'RES-110', full_name = 'Maya Patel'
WHERE resident_number = 'DEMO-003';
UPDATE residents SET resident_number = 'RES-111', full_name = 'Jonah Williams'
WHERE resident_number = 'DEMO-004';

UPDATE daily_care_logs
SET additional_notes = 'Morning care record.'
WHERE additional_notes = 'Demo record for workflow testing.';

UPDATE notifications
SET title = 'Workspace ready',
    body = 'Resident care records and shift documentation are ready for use.'
WHERE title = 'Demo workspace ready';

UPDATE medications
SET medication_name = 'Metformin HCl', prescribing_professional = 'Dr. Robert Vance, MD'
WHERE medication_name = 'Demo medication';

UPDATE incident_reports
SET incident_reference = 'INC-20261124-001',
    location = 'Maplewood House 4 kitchen',
    description = 'Resident requested additional support during the morning routine.'
WHERE incident_reference = 'DEMO-INC-001';

UPDATE appointments
SET provider_name = 'Dr. Robert Vance, MD',
    location = 'Maplewood Health Clinic',
    notes = 'Routine medical review.'
WHERE provider_name = 'Dr. Demo Provider';

UPDATE shift_handover_notes
SET residents_attention = 'RES-108 has a medical appointment coming up.',
    medication_concerns = 'Morning medication administered as scheduled.',
    general_instructions = 'Continue calm transition support and document observations.'
WHERE general_instructions = 'Continue calm transition support and document observations.';
