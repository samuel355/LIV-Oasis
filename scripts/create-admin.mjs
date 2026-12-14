import pg from "pg";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
const [emailArg, password, fullName = "Super Administrator"] =
  process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
const [firstName, ...lastParts] = fullName.trim().split(/\s+/);
const lastName = lastParts.join(" ") || firstName;
if (!email || !password) {
  console.error(
    "Usage: npm run db:create-admin -- admin@example.com 'strong-password' 'Full Name'",
  );
  process.exit(1);
}
if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is not configured");

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(
    /([?&])sslmode=[^&]*&?/i,
    "$1",
  ).replace(/[?&]$/, ""),
  ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
  options: "-c search_path=alberta,public",
});

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await pool.query(
    `INSERT INTO users (email, first_name, last_name, full_name, password_hash, role_id)
     VALUES ($1, $2, $3, $4, $5, (SELECT id FROM roles WHERE name = 'super_admin'))
     ON CONFLICT (email) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name,
       full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash, status = 'active'
     RETURNING email`,
    [email, firstName, lastName, fullName, passwordHash],
  );
  console.log(`Admin account ready: ${result.rows[0].email}`);
} finally {
  await pool.end();
}
