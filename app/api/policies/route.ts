import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("policies.view") && !permissions.includes("policies.manage")) {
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
     WHERE p.is_published = true OR $1 = true
     GROUP BY p.id
     ORDER BY p.display_order, p.title`,
    [permissions.includes("policies.manage")]
  );
  return NextResponse.json({ policies: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("policies.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.title?.trim() || !body.content?.trim()) {
    return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO policies_procedures (title, category, summary, content, display_order, created_by)
     VALUES ($1, $2, $3, $4, COALESCE(NULLIF($5, '')::integer, 0), $6)
     RETURNING id`,
    [body.title.trim(), body.category?.trim() || "General", body.summary?.trim() || "",
      body.content.trim(), body.displayOrder || "", session.id]
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}
