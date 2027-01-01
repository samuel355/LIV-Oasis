import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

function isConnectivityError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code =
    "code" in error && typeof error.code === "string" ? error.code : "";
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";
  return [
    "ENOTFOUND",
    "EAI_AGAIN",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "ETIMEDOUT",
    "ECONNREFUSED",
    "ECONNRESET",
    "EPIPE",
  ].includes(code) || message.includes("getaddrinfo");
}

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !body.password) {
    return NextResponse.json(
      { error: "Email and password are required" },
      { status: 400 },
    );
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
      institution_id: string | null;
    }>(
      `SELECT u.id, u.email, u.first_name, u.last_name,
              COALESCE(NULLIF(trim(concat_ws(' ', u.first_name, u.last_name)), ''), u.full_name) AS full_name,
              u.password_hash, r.name AS role,
              (SELECT iu.institution_id FROM institution_users iu
               WHERE iu.user_id = u.id AND iu.status = 'active'
               ORDER BY iu.is_primary DESC LIMIT 1) AS institution_id
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE lower(u.email) = $1 AND u.status = 'active'`,
      [email],
    );
    const user = result.rows[0];
    if (!user || !(await compare(body.password, user.password_hash))) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    await getPool().query(
      "UPDATE users SET last_login_at = now() WHERE id = $1",
      [user.id],
    );
    await createSession({
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      institutionId: user.institution_id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.json(
      {
        error: isConnectivityError(error)
          ? "No internet connection. Check your network connection and try again."
          : "Unable to sign in right now. Please try again.",
      },
      { status: 503 },
    );
  }
}
