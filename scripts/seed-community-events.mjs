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

const posts = [
  {
    title: "Community Garden Morning",
    date: "2026-04-18",
    category: "community",
    location: "Maplewood Community Garden",
    summary:
      "Residents spent a bright spring morning planting herbs, watering seedlings, and choosing vegetables for the summer garden.",
    participants:
      "Amara Johnson, Noah Williams, Sofia Martinez, and the Maplewood support team.",
    reflections:
      "Residents enjoyed working together and taking ownership of the garden beds. Sofia selected the herb section and created a watering reminder. The group agreed to check the seedlings twice each week.",
  },
  {
    title: "Cultural Cooking Afternoon",
    date: "2026-05-09",
    category: "cultural",
    location: "Maplewood House 4 kitchen",
    summary:
      "The house hosted a shared cooking afternoon where residents explored family recipes and prepared a meal together.",
    participants: "Residents and staff from Maplewood House 4.",
    reflections:
      "The afternoon created opportunities for storytelling, choice-making, and practical kitchen skills. Residents contributed recipes from their families and voted on the menu for the next cooking session.",
  },
  {
    title: "Accessible Art Gallery Visit",
    date: "2026-06-02",
    category: "outing",
    location: "Riverside Arts Centre",
    summary:
      "Residents visited the Riverside Arts Centre for an accessible exhibition featuring local artists and community photography.",
    participants: "Ethan Brown, Grace Okafor, Liam Chen, and support staff.",
    reflections:
      "The quiet gallery hours supported comfortable participation. Ethan particularly enjoyed the photography exhibit, while Grace chose a print for the shared lounge. Transport and seating arrangements worked well and will be used for future outings.",
  },
  {
    title: "Summer Welcome Picnic",
    date: "2026-06-21",
    category: "celebration",
    location: "Maplewood House 4 garden",
    summary:
      "Residents, families, and the care team gathered for a summer picnic with music, games, and shared refreshments.",
    participants: "Residents, families, friends, and the LIV Oasis care team.",
    reflections:
      "The picnic was well attended and residents helped choose the music and activities. The garden games encouraged social connection, and families shared positive feedback about the welcoming atmosphere.",
  },
  {
    title: "Local Library Learning Visit",
    date: "2026-07-07",
    category: "community",
    location: "East Glen Public Library",
    summary:
      "Residents visited the library to explore new books, digital resources, and the library’s summer learning program.",
    participants: "Sofia Martinez, Liam Chen, and the community support team.",
    reflections:
      "Residents registered for library cards and selected books to bring home. Liam chose a beginner technology guide, while Sofia joined the library’s creative writing notice list. Staff will support a follow-up visit next month.",
  },
];

try {
  await pool.query("BEGIN");
  const institution = await pool.query(
    "SELECT id FROM institutions WHERE slug = 'liv-oasis'",
  );
  if (!institution.rows[0])
    throw new Error("The LIV Oasis institution does not exist.");
  const author = await pool.query(
    `SELECT id FROM users
     WHERE status = 'active'
     ORDER BY CASE WHEN role_id = (SELECT id FROM roles WHERE name = 'super_admin') THEN 0 ELSE 1 END, created_at
     LIMIT 1`,
  );
  if (!author.rows[0])
    throw new Error("No active user exists to attribute demo blog posts.");

  for (const post of posts) {
    await pool.query(
      `INSERT INTO community_events (
        institution_id, title, event_date, category, location, summary,
        participants, reflections, created_by, updated_by
      )
      SELECT $1, $2, $3::date, $4, $5, $6, $7, $8, $9, $9
      WHERE NOT EXISTS (
        SELECT 1 FROM community_events WHERE institution_id = $1 AND title = $2
      )`,
      [
        institution.rows[0].id,
        post.title,
        post.date,
        post.category,
        post.location,
        post.summary,
        post.participants,
        post.reflections,
        author.rows[0].id,
      ],
    );
  }
  await pool.query("COMMIT");
  console.log(`Seeded ${posts.length} demo community blog posts.`);
} catch (error) {
  await pool.query("ROLLBACK");
  throw error;
} finally {
  await pool.end();
}
