import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });
if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is not configured");

const tables = [
  "roles",
  "permissions",
  "role_permissions",
  "facilities",
  "users",
  "user_facilities",
  "residents",
  "daily_care_logs",
  "audit_logs",
  "notifications",
  "staff_records",
  "medications",
  "medication_administration",
  "incident_reports",
  "health_records",
  "appointments",
  "behaviour_records",
  "resident_staff_assignments",
  "shift_handover_notes",
];
const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(
    /([?&])sslmode=[^&]*&?/i,
    "$1",
  ).replace(/[?&]$/, ""),
  ssl: { rejectUnauthorized: false },
});
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("CREATE SCHEMA IF NOT EXISTS alberta");
  for (const table of tables) {
    const exists = await client.query(
      "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1)",
      [table],
    );
    if (exists.rows[0].exists) {
      await client.query(`ALTER TABLE public."${table}" SET SCHEMA alberta`);
      console.log(`Moved ${table}`);
    }
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
