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

const images = [
  [
    "Community Garden Morning",
    [
      "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1591857177580-dc82b9ac4e1e?auto=format&fit=crop&w=1400&q=85",
    ],
  ],
  [
    "Cultural Cooking Afternoon",
    [
      "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1556761223-4c4282c73f77?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1556910103-1c02745b6f3c?auto=format&fit=crop&w=1400&q=85",
    ],
  ],
  [
    "Accessible Art Gallery Visit",
    [
      "https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1577083552431-6e5fd01988a5?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=1400&q=85",
    ],
  ],
  [
    "Summer Welcome Picnic",
    [
      "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1504150558240-0b4fd8946624?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1472653431158-6364773b2a56?auto=format&fit=crop&w=1400&q=85",
    ],
  ],
  [
    "Local Library Learning Visit",
    [
      "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=85",
      "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1400&q=85",
    ],
  ],
];

try {
  await pool.query("BEGIN");
  for (const [title, imageUrls] of images) {
    const [imageUrl, ...galleryUrls] = imageUrls;
    await pool.query(
      `UPDATE community_events
       SET cover_image_url = $1, updated_at = now()
       WHERE title = $2 AND institution_id = (SELECT id FROM institutions WHERE slug = 'liv-oasis')`,
      [imageUrl, title],
    );
    const event = await pool.query(
      `SELECT id FROM community_events
       WHERE title = $1 AND institution_id = (SELECT id FROM institutions WHERE slug = 'liv-oasis')`,
      [title],
    );
    for (const [index, galleryUrl] of galleryUrls.entries()) {
      await pool.query(
        `INSERT INTO community_event_images (event_id, image_url, alt_text, sort_order)
         SELECT $1, $2, $3, $4
         WHERE NOT EXISTS (
           SELECT 1 FROM community_event_images WHERE event_id = $1 AND image_url = $2
         )`,
        [
          event.rows[0]?.id,
          galleryUrl,
          `${title} gallery image ${index + 2}`,
          index + 1,
        ],
      );
    }
  }
  await pool.query("COMMIT");
  console.log(
    `Added cover and gallery images to ${images.length} demo blog posts.`,
  );
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
