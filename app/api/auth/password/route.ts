import { compare, hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (
    !body.currentPassword ||
    !body.newPassword ||
    body.newPassword.length < 10
  ) {
    return NextResponse.json(
      {
        error:
          "Current password and a new password of at least 10 characters are required",
      },
      { status: 400 },
    );
  }
  const result = await getPool().query<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = $1",
    [session.id],
  );
  if (
    !result.rows[0] ||
    !(await compare(body.currentPassword, result.rows[0].password_hash))
  ) {
    return NextResponse.json(
      { error: "Current password is incorrect" },
      { status: 401 },
    );
  }
  await getPool().query(
    "UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2",
    [await hash(body.newPassword, 12), session.id],
  );
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
     VALUES ($1, 'password_changed', 'user', $1)`,
    [session.id],
  );
  return NextResponse.json({ ok: true });
}
