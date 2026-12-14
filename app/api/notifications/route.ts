import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await getPool().query(
    `SELECT id, title, body, type, read_at, created_at
     FROM notifications WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 20`,
    [session.id],
  );
  return NextResponse.json({ notifications: result.rows });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as { id?: string };
  await getPool().query(
    body.id
      ? "UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND user_id = $2"
      : "UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE user_id = $1",
    body.id ? [body.id, session.id] : [session.id],
  );
  return NextResponse.json({ ok: true });
}
