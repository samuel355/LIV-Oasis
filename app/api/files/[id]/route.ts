import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as { status?: "uploaded" | "failed" };
  if (!body.status) return NextResponse.json({ error: "Upload status is required" }, { status: 400 });
  const result = await getPool().query(
    `UPDATE documents SET status = $1, uploaded_at = CASE WHEN $1 = 'uploaded' THEN now() ELSE uploaded_at END
     WHERE id = $2 AND uploaded_by = $3 RETURNING id`,
    [body.status, context.params.id, session.id]
  );
  if (!result.rowCount) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
