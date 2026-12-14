import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: ".env.local" });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(/([?&])sslmode=[^&]*&?/i, "$1").replace(/[?&]$/, ""),
  ssl: { rejectUnauthorized: false },
  options: "-c search_path=alberta,public"
});

const images = [
  ["Community Garden Morning", "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1400&q=85"],
  ["Cultural Cooking Afternoon", "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1400&q=85"],
  ["Accessible Art Gallery Visit", "https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1400&q=85"],
  ["Summer Welcome Picnic", "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1400&q=85"],
  ["Local Library Learning Visit", "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1400&q=85"]
];

try {
  await pool.query("BEGIN");
  for (const [title, imageUrl] of images) {
    await pool.query(
      `UPDATE community_events
       SET cover_image_url = $1, updated_at = now()
       WHERE title = $2 AND institution_id = (SELECT id FROM institutions WHERE slug = 'liv-oasis')`,
      [imageUrl, title]
    );
  }
  await pool.query("COMMIT");
  console.log(`Added real cover images to ${images.length} demo blog posts.`);
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
