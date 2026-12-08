import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !body.password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  try {
    const result = await getPool().query<{
      id: string;
      email: string;
      first_name: string | null;
      last_name: string | null;
      full_name: string;
      password_hash: string;
      role: string;
    }>(
      `SELECT u.id, u.email, u.first_name, u.last_name,
              COALESCE(NULLIF(trim(concat_ws(' ', u.first_name, u.last_name)), ''), u.full_name) AS full_name,
              u.password_hash, r.name AS role
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE lower(u.email) = $1 AND u.status = 'active'`,
      [email]
    );
    const user = result.rows[0];
    if (!user || !(await compare(body.password, user.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    await getPool().query("UPDATE users SET last_login_at = now() WHERE id = $1", [user.id]);
    await createSession({ id: user.id, email: user.email, fullName: user.full_name, role: user.role });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 });
  }
}
