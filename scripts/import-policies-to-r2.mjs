import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import dotenv from "dotenv";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import pg from "pg";

const { Pool } = pg;
dotenv.config({ path: ".env.local" });
const root = path.resolve("OLHS Policies and Procedures");
const headings = [
  {
    title: "Client Rights, Safety and Service Delivery",
    folder: "Client Rights, Saferty and Service Delivery",
  },
  {
    title: "Human Resources and Volunteers",
    folder: "Human Resources and Volunteers",
  },
  {
    title: "OLHS Operations, Finance and Governance",
    folder: "OLHS Operations, Finance and Governance",
  },
  {
    title: "Privacy, Confidentiality, Recordkeeping",
    folder: "Privacy, Confidentiality, Recordkeeping",
  },
  {
    title: "Workplace Health, Safety and Risk Management",
    folder: "Workplace Health, Safety and Risk Management",
  },
];

function storage() {
  const endpoint = new URL(process.env.S3_API);
  endpoint.pathname = "";
  endpoint.search = "";
  endpoint.hash = "";
  return {
    bucket: process.env.R2_BUCKET,
    client: new S3Client({
      region: "auto",
      endpoint: endpoint.toString().replace(/\/$/, ""),
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    }),
  };
}

for (const name of [
  "DATABASE_URL",
  "S3_API",
  "R2_BUCKET",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
]) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL.replace(
    /([?&])sslmode=[^&]*&?/i,
    "$1",
  ).replace(/[?&]$/, ""),
  ssl: process.env.SSL === "false" ? false : { rejectUnauthorized: false },
  options: "-c search_path=alberta,public",
});
const store = storage();
const admin = await pool.query(
  `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
   WHERE r.name IN ('super_admin', 'administrator') AND u.status = 'active'
   ORDER BY CASE WHEN r.name = 'super_admin' THEN 0 ELSE 1 END LIMIT 1`,
);
if (!admin.rows[0])
  throw new Error("An active super administrator or administrator is required");

for (let index = 0; index < headings.length; index += 1) {
  const heading = headings[index];
  const folder = path.join(root, heading.folder);
  const existing = await pool.query(
    "SELECT id FROM policies_procedures WHERE title = $1 LIMIT 1",
    [heading.title],
  );
  const policy =
    existing.rows[0] ??
    (
      await pool.query(
        `INSERT INTO policies_procedures (title, category, summary, content, display_order, created_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          heading.title,
          heading.title,
          `Official ${heading.title} policies and procedures.`,
          `This section contains the approved ${heading.title.toLowerCase()} policy documents.`,
          index,
          admin.rows[0].id,
        ],
      )
    ).rows[0];
  const files = (await readdir(folder)).filter((file) =>
    file.toLowerCase().endsWith(".pdf"),
  );
  for (const fileName of files) {
    const already = await pool.query(
      "SELECT id FROM documents WHERE entity_type = 'policy' AND entity_id = $1 AND file_name = $2 LIMIT 1",
      [policy.id, fileName],
    );
    if (already.rows[0]) continue;
    const filePath = path.join(folder, fileName);
    const fileStat = await stat(filePath);
    const objectKey = `policy/${policy.id}/${crypto.randomUUID()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    await store.client.send(
      new PutObjectCommand({
        Bucket: store.bucket,
        Key: objectKey,
        Body: await readFile(filePath),
        ContentType: "application/pdf",
        ContentLength: fileStat.size,
      }),
    );
    await pool.query(
      `INSERT INTO documents (
        entity_type, entity_id, file_name, mime_type, size_bytes, storage_provider,
        bucket_name, object_key, uploaded_by, status, uploaded_at
       ) VALUES ('policy', $1, $2, 'application/pdf', $3, 'r2', $4, $5, $6, 'uploaded', now())`,
      [
        policy.id,
        fileName,
        fileStat.size,
        store.bucket,
        objectKey,
        admin.rows[0].id,
      ],
    );
    console.log(`Imported ${heading.title} / ${fileName}`);
  }
}

await pool.end();
