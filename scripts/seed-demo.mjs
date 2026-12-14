import dotenv from "dotenv";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

dotenv.config({ path: ".env.local" });
if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is not configured");

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(
    /([?&])sslmode=[^&]*&?/i,
    "$1",
  ).replace(/[?&]$/, ""),
  ssl: { rejectUnauthorized: false },
  options: "-c search_path=alberta,public",
});

const residentsToSeed = [
  [
    "RES-108",
    "Elena Rostova",
    "1951-12-04",
    "Female",
    "2024-03-15",
    "Penicillin",
    "Low sugar",
  ],
  [
    "RES-109",
    "Arthur Henderson",
    "1948-06-22",
    "Male",
    "2023-11-15",
    "None known",
    "Low sodium",
  ],
  [
    "RES-110",
    "Maya Patel",
    "1995-02-19",
    "Female",
    "2025-01-08",
    "Latex",
    "No dietary restrictions",
  ],
  [
    "RES-111",
    "Jonah Williams",
    "1982-08-06",
    "Male",
    "2024-09-22",
    "None known",
    "Texture modified",
  ],
];

const staffToSeed = [
  [
    "Sarah",
    "Jensen",
    "sarah.jensen@oasisliving.org",
    "Clinical Supervisor",
    "supervisor",
  ],
  ["Maria", "Santos", "maria.santos@oasisliving.org", "Staff", "staff"],
  ["Taylor", "Brooks", "taylor.brooks@oasisliving.org", "Staff", "staff"],
];

try {
  await pool.query("BEGIN");
  const admin = await pool.query(
    "SELECT id FROM users WHERE lower(email) = lower($1)",
    ["sammy.osei188@gmail.com"],
  );
  if (!admin.rows[0])
    throw new Error(
      "Create the superadmin account before seeding resident data",
    );

  const facility = await pool.query(
    `INSERT INTO facilities (name, address, phone)
     VALUES ('Maplewood House 4', '4 Maplewood Lane', '(555) 010-2026')
     ON CONFLICT DO NOTHING
     RETURNING id`,
  );
  const facilityId =
    facility.rows[0]?.id ??
    (
      await pool.query(
        "SELECT id FROM facilities WHERE name = 'Maplewood House 4'",
      )
    ).rows[0].id;
  const staffUsers = [];
  for (const [firstName, lastName, email, jobTitle, role] of staffToSeed) {
    const user = await pool.query(
      `INSERT INTO users (email, first_name, last_name, full_name, password_hash, role_id)
       VALUES ($1, $2, $3, $4, $5, (SELECT id FROM roles WHERE name = $6))
       ON CONFLICT (email) DO UPDATE SET first_name = EXCLUDED.first_name,
         last_name = EXCLUDED.last_name, full_name = EXCLUDED.full_name, role_id = EXCLUDED.role_id
       RETURNING id`,
      [
        email,
        firstName,
        lastName,
        `${firstName} ${lastName}`,
        await bcrypt.hash(randomUUID(), 12),
        role,
      ],
    );
    staffUsers.push({ id: user.rows[0].id, firstName, lastName });
    await pool.query(
      `INSERT INTO staff_records (user_id, job_title)
       VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET job_title = EXCLUDED.job_title`,
      [user.rows[0].id, jobTitle],
    );
    await pool.query(
      `INSERT INTO user_facilities (user_id, facility_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [user.rows[0].id, facilityId],
    );
  }
  const primaryStaffId = staffUsers[0].id;
  const incomingStaffId = staffUsers[1].id;
  await pool.query(
    `INSERT INTO staff_records (user_id, job_title)
     VALUES ($1, 'Super Administrator')
     ON CONFLICT (user_id) DO NOTHING`,
    [admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO notifications (user_id, title, body, type)
     SELECT $1, 'Workspace ready', 'Resident care records and shift documentation are ready for use.', 'system'
     WHERE NOT EXISTS (
       SELECT 1 FROM notifications WHERE user_id = $1 AND title = 'Workspace ready'
     )`,
    [admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO cleaning_checklists (facility_id, area, completed_by, notes)
     SELECT $1, 'Kitchen', $2, 'Surfaces sanitised and food storage checked.'
     WHERE NOT EXISTS (
       SELECT 1 FROM cleaning_checklists
       WHERE facility_id = $1 AND area = 'Kitchen' AND checklist_date = current_date
     )`,
    [facilityId, primaryStaffId],
  );
  await pool.query(
    `INSERT INTO maintenance_requests (facility_id, issue, priority, reported_by)
     SELECT $1, 'Front hallway light requires replacement.', 'normal', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM maintenance_requests
       WHERE facility_id = $1 AND issue = 'Front hallway light requires replacement.'
     )`,
    [facilityId, primaryStaffId],
  );
  await pool.query(
    `INSERT INTO inventory_items (facility_id, item_name, category, quantity, unit, expiry_date, storage_location, dietary_notes, recorded_by)
     SELECT $1, 'Whole milk', 'food', 6, 'cartons', current_date + 12, 'Main refrigerator', 'Check dairy-free alternatives for Elena Rostova.', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM inventory_items WHERE facility_id = $1 AND item_name = 'Whole milk'
     )`,
    [facilityId, primaryStaffId],
  );

  for (const [
    number,
    name,
    dob,
    gender,
    admission,
    allergies,
    diet,
  ] of residentsToSeed) {
    const resident = await pool.query(
      `INSERT INTO residents (
         facility_id, resident_number, full_name, date_of_birth, gender,
         admission_date, allergies, dietary_requirements, created_by, updated_by
       ) VALUES ($1, $2, $3, $4::date, $5, $6::date, $7, $8, $9, $9)
       ON CONFLICT (resident_number) DO UPDATE SET facility_id = EXCLUDED.facility_id
       RETURNING id`,
      [
        facilityId,
        number,
        name,
        dob,
        gender,
        admission,
        allergies,
        diet,
        admin.rows[0].id,
      ],
    );
    const residentId = resident.rows[0].id;
    await pool.query(
      `INSERT INTO daily_care_logs (
         resident_id, staff_user_id, facility_id, entry_date, entry_time, shift,
         status, general_presentation, mood, meals_nutrition, fluid_intake,
         activities, support_provided, support_outcome, additional_notes
       )
       SELECT $1, $2, $3, current_date, localtime, 'morning', 'submitted',
              'Presented well and engaged with staff.', 'Calm and settled.',
              'Breakfast completed.', 'Good fluid intake.',
              'Participated in morning routine.', 'Prompting with personal care.',
              'Routine completed successfully.', 'Morning care record.'
       WHERE NOT EXISTS (
         SELECT 1 FROM daily_care_logs
         WHERE resident_id = $1 AND entry_date = current_date AND additional_notes = 'Morning care record.'
       )`,
      [residentId, primaryStaffId, facilityId],
    );
  }
  const demoNotes = [
    [
      "RES-108",
      0,
      "morning",
      primaryStaffId,
      "Elena was bright and engaged during breakfast. She asked about the afternoon garden activity.",
      "Calm and chatty.",
      "Breakfast completed and fluids encouraged.",
      "Morning check-in completed.",
    ],
    [
      "RES-108",
      1,
      "afternoon",
      incomingStaffId,
      "Elena returned from a short walk and settled comfortably in the lounge.",
      "Relaxed after activity.",
      "Joined the garden walk with staff support.",
      "No concerns raised during handover.",
    ],
    [
      "RES-109",
      0,
      "morning",
      primaryStaffId,
      "Arthur needed gentle prompting with his morning routine and then joined the communal breakfast.",
      "Quiet but settled.",
      "Accepted breakfast and maintained good fluid intake.",
      "Continue offering extra time for transitions.",
    ],
    [
      "RES-110",
      2,
      "night",
      incomingStaffId,
      "Maya completed her evening routine and spent time reading before lights out.",
      "Settled and focused.",
      "Independent with most evening tasks.",
      "Sleep routine appeared consistent.",
    ],
    [
      "RES-111",
      3,
      "afternoon",
      primaryStaffId,
      "Jonah participated in a music activity and chose two songs for the group.",
      "Positive and expressive.",
      "Staff supported communication choices using the visual board.",
      "Activity was completed successfully.",
    ],
  ];
  for (const [
    number,
    daysAgo,
    shift,
    staffId,
    presentation,
    mood,
    activities,
    additionalNotes,
  ] of demoNotes) {
    const resident = await pool.query(
      "SELECT id FROM residents WHERE resident_number = $1",
      [number],
    );
    if (!resident.rows[0]) continue;
    await pool.query(
      `INSERT INTO daily_care_logs (
         resident_id, staff_user_id, facility_id, entry_date, entry_time, shift,
         status, general_presentation, mood, activities, support_provided,
         support_outcome, additional_notes
       )
       SELECT $1, $2, $3, current_date - $4::int, time '09:30' + ($4::int * interval '1 hour'),
              $5, 'submitted', $6, $7, $8,
              'Staff offered encouragement and remained available.',
              'Resident engaged at their own pace.', $9
       WHERE NOT EXISTS (
         SELECT 1 FROM daily_care_logs
         WHERE resident_id = $1 AND additional_notes = $9
       )`,
      [
        resident.rows[0].id,
        staffId,
        facilityId,
        daysAgo,
        shift,
        presentation,
        mood,
        activities,
        additionalNotes,
      ],
    );
  }
  const resident = await pool.query(
    "SELECT id, facility_id FROM residents WHERE resident_number = 'RES-108'",
  );
  await pool.query(
    `INSERT INTO medications (
       resident_id, medication_name, prescribed_dose, route, frequency,
       scheduled_times, prescribing_professional, special_instructions, created_by
     )
     SELECT $1, 'Metformin HCl', '500 mg', 'oral', 'twice daily',
            '08:00, 20:00', 'Dr. Robert Vance, MD', 'Take with food.', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM medications WHERE resident_id = $1 AND medication_name = 'Metformin HCl'
     )`,
    [resident.rows[0].id, admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO incident_reports (
       incident_reference, resident_id, facility_id, occurred_at, location,
       category, description, immediate_actions, status, reporting_user_id
     )
     SELECT 'INC-20261124-001', $1, $2, current_date + time '09:15',
          'Maplewood House 4 kitchen', 'other', 'Resident requested additional support during the morning routine.',
            'Staff provided reassurance and documented the event.', 'submitted', $3
     WHERE NOT EXISTS (
     SELECT 1 FROM incident_reports WHERE incident_reference = 'INC-20261124-001'
     )`,
    [resident.rows[0].id, resident.rows[0].facility_id, admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO appointments (
       resident_id, appointment_type, appointment_at, provider_name, location,
       notes, created_by
     )
     SELECT $1, 'medical', current_date + interval '2 days' + time '10:30',
            'Dr. Robert Vance, MD', 'Maplewood Health Clinic',
            'Routine medical review.', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM appointments
       WHERE resident_id = $1 AND provider_name = 'Dr. Robert Vance, MD'
     )`,
    [resident.rows[0].id, admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO behaviour_records (
       resident_id, observed_at, antecedent, behaviour,
       staff_response, intervention_used, resident_response, outcome, recorded_by
     )
     SELECT $1, now() - interval '2 hours', 'Transition to a new activity.',
            'Resident asked for additional preparation time before joining the activity.',
            'Staff acknowledged the request and offered a clear choice.',
            'Visual schedule and a five-minute transition warning.',
            'Resident chose to join after the warning.',
            'Transition completed calmly.', $2
     WHERE NOT EXISTS (
       SELECT 1 FROM behaviour_records
       WHERE resident_id = $1 AND behaviour LIKE 'Resident asked for additional preparation%'
     )`,
    [resident.rows[0].id, admin.rows[0].id],
  );
  await pool.query(
    `INSERT INTO resident_staff_assignments (resident_id, staff_user_id, assigned_by)
     SELECT $1, $2, $2
     WHERE NOT EXISTS (
       SELECT 1 FROM resident_staff_assignments
       WHERE resident_id = $1 AND staff_user_id = $2 AND status = 'active'
     )`,
    [resident.rows[0].id, primaryStaffId],
  );
  await pool.query(
    `INSERT INTO shift_handover_notes (
       facility_id, shift_date, shift_type, outgoing_staff_id, incoming_staff_id,
       residents_attention, health_concerns, medication_concerns,
       outstanding_tasks, general_instructions
     )
     SELECT $1, current_date, 'morning', $2, $2,
            'RES-108 has a medical appointment coming up.',
            'No new health concerns observed.',
            'Morning medication administered as scheduled.',
            'Confirm transport arrangements for the appointment.',
            'Continue calm transition support and document observations.'
     WHERE NOT EXISTS (
       SELECT 1 FROM shift_handover_notes
       WHERE shift_date = current_date AND shift_type = 'morning'
         AND general_instructions = 'Continue calm transition support and document observations.'
     )`,
    [resident.rows[0].facility_id, primaryStaffId],
  );
  await pool.query("COMMIT");
  console.log(`Seeded ${residentsToSeed.length} residents and care records.`);
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
