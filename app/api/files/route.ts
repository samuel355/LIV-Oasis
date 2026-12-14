import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entityType");
  const entityId = searchParams.get("entityId");
  if (!entityType || !entityId) {
    return NextResponse.json(
      { error: "Document target is required" },
      { status: 400 },
    );
  }

  if (entityType === "resident") {
    const authorizedIds = await getAuthorizedResidentIds(
      session.id,
      session.role,
    );
    if (authorizedIds && !authorizedIds.includes(entityId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const result = await getPool().query(
    `SELECT id, file_name, mime_type, size_bytes, category, expires_on, uploaded_at
     FROM documents
     WHERE entity_type = $1 AND entity_id = $2 AND status = 'uploaded'
     ORDER BY uploaded_at DESC NULLS LAST, created_at DESC`,
    [entityType, entityId],
  );
  return NextResponse.json({ documents: result.rows });
}
