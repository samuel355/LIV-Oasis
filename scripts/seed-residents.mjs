import dotenv from "dotenv";
import pg from "pg";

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

const residents = [
  {
    number: "DEMO-001",
    name: "Amara Johnson",
    dob: "2001-04-18",
    gender: "Female",
    pronouns: "she/her",
    admission: "2024-06-10",
    allergies: "Peanuts",
    dietary: "Peanut-free meals; prefers soft foods",
    mobility: "Independent indoors; uses support on longer outings",
    communication:
      "Uses clear verbal communication; allow extra processing time",
    support: "Support with budgeting, appointments, and community travel",
    medications: "See current MAR",
    pharmacy: "Maplewood Community Pharmacy",
    pharmacyContact: "(555) 010-3001",
    mealPlan: "Breakfast at home; packed lunch on program days",
    sleeping: "Usually settles by 10:00 PM; prefers a quiet routine",
    toileting: "Independent",
    school: "Maplewood Adult Learning Centre",
    grade: "Vocational program",
  },
  {
    number: "DEMO-002",
    name: "Noah Williams",
    dob: "1998-09-02",
    gender: "Male",
    pronouns: "he/him",
    admission: "2023-10-02",
    allergies: "No known allergies",
    dietary: "Low sodium",
    mobility: "Independent; monitor fatigue",
    communication: "Short questions and visual choices work well",
    support: "Prompting with personal care and transitions",
    medications: "See current MAR",
    pharmacy: "Maplewood Community Pharmacy",
    pharmacyContact: "(555) 010-3001",
    mealPlan: "Regular meals with low-sodium alternatives",
    sleeping: "Early riser; usually awake by 6:30 AM",
    toileting: "Independent with reminders",
    school: "Northside Skills Program",
    grade: "Level 2",
  },
  {
    number: "DEMO-003",
    name: "Sofia Martinez",
    dob: "2005-01-27",
    gender: "Female",
    pronouns: "she/her",
    admission: "2025-02-14",
    allergies: "Latex",
    dietary: "Vegetarian",
    mobility: "Independent",
    communication: "Prefers written reminders and predictable routines",
    support: "Support with emotional regulation and scheduling",
    medications: "See current MAR",
    pharmacy: "Riverside Pharmacy",
    pharmacyContact: "(555) 010-3002",
    mealPlan: "Vegetarian meals; enjoys fresh fruit",
    sleeping: "Needs a wind-down routine before bed",
    toileting: "Independent",
    school: "East Glen High School",
    grade: "Grade 12",
  },
  {
    number: "DEMO-004",
    name: "Ethan Brown",
    dob: "1987-11-11",
    gender: "Male",
    pronouns: "he/him",
    admission: "2022-08-21",
    allergies: "None known",
    dietary: "Texture-modified meals",
    mobility: "Uses a walker for community distances",
    communication: "Responds well to calm, direct communication",
    support: "Support with mobility, meal preparation, and appointments",
    medications: "See current MAR",
    pharmacy: "Riverside Pharmacy",
    pharmacyContact: "(555) 010-3002",
    mealPlan: "Texture-modified meals and supervised dining",
    sleeping: "Regular sleep pattern; prefers door slightly open",
    toileting: "Independent with mobility support nearby",
    school: "N/A",
    grade: "N/A",
  },
  {
    number: "DEMO-005",
    name: "Liam Chen",
    dob: "2010-07-30",
    gender: "Male",
    pronouns: "he/him",
    admission: "2025-09-01",
    allergies: "Dairy sensitivity",
    dietary: "Dairy-free alternatives",
    mobility: "Independent",
    communication: "Uses verbal communication and visual schedule",
    support: "Support with school routine, hygiene, and social activities",
    medications: "See current MAR",
    pharmacy: "Maplewood Community Pharmacy",
    pharmacyContact: "(555) 010-3001",
    mealPlan: "Dairy-free meals and snacks",
    sleeping: "Consistent bedtime routine; likes a night light",
    toileting: "Independent",
    school: "East Glen Middle School",
    grade: "Grade 10",
  },
  {
    number: "DEMO-006",
    name: "Grace Okafor",
    dob: "1976-03-16",
    gender: "Female",
    pronouns: "she/her",
    admission: "2021-05-04",
    allergies: "Penicillin",
    dietary: "No dietary restrictions",
    mobility: "Independent indoors; wheelchair for extended outings",
    communication: "Clear verbal communication; involve her in all decisions",
    support: "Support with transportation, health appointments, and finances",
    medications: "See current MAR",
    pharmacy: "Lakeside Pharmacy",
    pharmacyContact: "(555) 010-3003",
    mealPlan: "Regular meals; prefers tea with breakfast",
    sleeping: "Usually asleep by 9:30 PM",
    toileting: "Independent",
    school: "N/A",
    grade: "N/A",
  },
];

try {
  await pool.query("BEGIN");
  const facility = await pool.query(
    `SELECT f.id
     FROM facilities f
     JOIN institutions i ON i.id = f.institution_id
     WHERE i.slug = 'liv-oasis' AND f.status = 'active'
     ORDER BY f.name
     LIMIT 1`,
  );
  if (!facility.rows[0])
    throw new Error(
      "No active LIV Oasis facility exists. Create a facility before seeding residents.",
    );

  for (const resident of residents) {
    await pool.query(
      `INSERT INTO residents (
         facility_id, resident_number, full_name, date_of_birth, gender, admission_date,
         allergies, dietary_requirements, mobility_requirements, communication_preferences,
         support_needs, pronouns, medications_summary, pharmacy_name, pharmacy_contact,
         meal_plan, sleeping_habits, toileting_support, school_name, school_grade
       ) VALUES ($1, $2, $3, $4::date, $5, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
       ON CONFLICT (resident_number) DO UPDATE SET
         facility_id = EXCLUDED.facility_id,
         full_name = EXCLUDED.full_name,
         date_of_birth = EXCLUDED.date_of_birth,
         gender = EXCLUDED.gender,
         admission_date = EXCLUDED.admission_date,
         allergies = EXCLUDED.allergies,
         dietary_requirements = EXCLUDED.dietary_requirements,
         mobility_requirements = EXCLUDED.mobility_requirements,
         communication_preferences = EXCLUDED.communication_preferences,
         support_needs = EXCLUDED.support_needs,
         pronouns = EXCLUDED.pronouns,
         medications_summary = EXCLUDED.medications_summary,
         pharmacy_name = EXCLUDED.pharmacy_name,
         pharmacy_contact = EXCLUDED.pharmacy_contact,
         meal_plan = EXCLUDED.meal_plan,
         sleeping_habits = EXCLUDED.sleeping_habits,
         toileting_support = EXCLUDED.toileting_support,
         school_name = EXCLUDED.school_name,
         school_grade = EXCLUDED.school_grade,
         updated_at = now()`,
      [
        facility.rows[0].id,
        resident.number,
        resident.name,
        resident.dob,
        resident.gender,
        resident.admission,
        resident.allergies,
        resident.dietary,
        resident.mobility,
        resident.communication,
        resident.support,
        resident.pronouns,
        resident.medications,
        resident.pharmacy,
        resident.pharmacyContact,
        resident.mealPlan,
        resident.sleeping,
        resident.toileting,
        resident.school,
        resident.grade,
      ],
    );
  }
  await pool.query("COMMIT");
  console.log(`Seeded ${residents.length} resident-only demo records.`);
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
