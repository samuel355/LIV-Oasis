import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getStorageConfig } from "@/lib/storage";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (
    !permissions.includes("policies.view") &&
    !permissions.includes("policies.manage")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const result = await getPool().query(
    `SELECT p.id, p.title, p.category, p.summary, p.content, p.is_published,
            p.display_order, p.created_at, p.updated_at,
            COALESCE(json_agg(json_build_object(
              'id', d.id, 'file_name', d.file_name, 'mime_type', d.mime_type,
              'size_bytes', d.size_bytes
            ) ORDER BY d.uploaded_at DESC NULLS LAST, d.created_at DESC)
            FILTER (WHERE d.id IS NOT NULL), '[]'::json) AS files
     FROM policies_procedures p
     LEFT JOIN documents d
       ON d.entity_type = 'policy' AND d.entity_id = p.id AND d.status = 'uploaded'
     WHERE p.institution_id = $1 AND (p.is_published = true OR $2 = true)
     GROUP BY p.id
     ORDER BY p.display_order, p.title`,
    [session.institutionId, permissions.includes("policies.manage")],
  );
  return NextResponse.json({ policies: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("policies.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.title?.trim() || !body.content?.trim()) {
    return NextResponse.json(
      { error: "Title and content are required" },
      { status: 400 },
    );
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO policies_procedures (institution_id, title, category, summary, content, display_order, created_by)
     VALUES ($1, $2, $3, $4, $5, COALESCE(NULLIF($6, '')::integer, 0), $7)
     RETURNING id`,
    [
      session.institutionId,
      body.title.trim(),
      body.category?.trim() || "General",
      body.summary?.trim() || "",
      body.content.trim(),
      body.displayOrder || "",
      session.id,
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("policies.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.id || !body.title?.trim() || !body.content?.trim())
    return NextResponse.json(
      { error: "Policy, title, and content are required" },
      { status: 400 },
    );
  const result = await getPool().query(
    `UPDATE policies_procedures
     SET title = $2, category = $3, summary = $4, content = $5,
         is_published = $6, display_order = COALESCE(NULLIF($7, '')::integer, 0), updated_at = now()
     WHERE id = $1 AND institution_id = $8 RETURNING id`,
    [
      body.id,
      body.title.trim(),
      body.category?.trim() || "General",
      body.summary?.trim() || "",
      body.content.trim(),
      body.isPublished !== "false",
      body.displayOrder || "",
      session.institutionId,
    ],
  );
  if (!result.rowCount)
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("policies.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "Policy is required" }, { status: 400 });
  const documents = await getPool().query<{
    bucket_name: string;
    object_key: string;
  }>(
    `SELECT d.bucket_name, d.object_key
     FROM documents d JOIN policies_procedures p ON p.id = d.entity_id
     WHERE d.entity_type = 'policy' AND d.entity_id = $1 AND d.status = 'uploaded'
       AND p.institution_id = $2`,
    [id, session.institutionId],
  );
  const policy = await getPool().query(
    "SELECT id FROM policies_procedures WHERE id = $1 AND institution_id = $2",
    [id, session.institutionId],
  );
  if (!policy.rowCount)
    return NextResponse.json({ error: "Policy not found" }, { status: 404 });
  try {
    const storage = getStorageConfig();
    for (const document of documents.rows) {
      await storage.client.send(
        new DeleteObjectCommand({
          Bucket: document.bucket_name,
          Key: document.object_key,
        }),
      );
    }
  } catch (error) {
    console.error("Policy resource deletion failed", error);
    return NextResponse.json(
      { error: "Attached policy PDFs could not be deleted" },
      { status: 503 },
    );
  }
  await getPool().query(
    "DELETE FROM documents WHERE entity_type = 'policy' AND entity_id = $1",
    [id],
  );
  await getPool().query(
    "DELETE FROM policies_procedures WHERE id = $1 AND institution_id = $2",
    [id, session.institutionId],
  );
  return NextResponse.json({ ok: true });
}
