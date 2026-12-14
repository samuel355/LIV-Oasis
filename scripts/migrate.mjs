import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
const { Pool } = pg;
const migrationFiles = (await readdir(new URL("../db/", import.meta.url)))
  .filter((file) => /^\d+_.*\.sql$/.test(file))
  .sort();
if (!process.env.DATABASE_URL)
  throw new Error("DATABASE_URL is not configured");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(
    /([?&])sslmode=[^&]*&?/i,
    "$1",
  ).replace(/[?&]$/, ""),
  ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
  options: "-c search_path=alberta,public",
});

const client = await pool.connect();
try {
  await client.query("CREATE SCHEMA IF NOT EXISTS alberta");
  await client.query("SET search_path TO alberta, public");
  for (const file of migrationFiles) {
    const sql = await readFile(
      new URL(`../db/${file}`, import.meta.url),
      "utf8",
    );
    await client.query(sql);
    console.log(`Applied ${file}`);
  }
  console.log("Database migration completed.");
} finally {
  client.release();
  await pool.end();
}
