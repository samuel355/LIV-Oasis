import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

function hashValue(value: string) {
  return createHash("sha256")
    .update(
      `${value}:${process.env.RESET_TOKEN_SECRET ?? process.env.JWT_ACCESS_SECRET ?? "development-only-secret"}`,
    )
    .digest("hex");
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    resetToken?: string;
    newPassword?: string;
  };
  const email = body.email?.trim().toLowerCase();
  const resetToken = body.resetToken?.trim();
  if (
    !email ||
    !resetToken ||
    !body.newPassword ||
    body.newPassword.length < 10
  ) {
    return NextResponse.json(
      {
        error:
          "A valid reset token and a new password of at least 10 characters are required",
      },
      { status: 400 },
    );
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ id: string; user_id: string }>(
      `SELECT id, user_id
       FROM password_reset_codes
       WHERE lower(email) = $1 AND reset_token_hash = $2
         AND verified_at IS NOT NULL AND used_at IS NULL AND expires_at > now()
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [email, hashValue(resetToken)],
    );
    const record = result.rows[0];
    if (!record) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "That reset session is invalid or has expired" },
        { status: 400 },
      );
    }

    await client.query(
      `UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`,
      [await hash(body.newPassword, 12), record.user_id],
    );
    await client.query(
      `UPDATE password_reset_codes SET used_at = now() WHERE id = $1`,
      [record.id],
    );
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'password_reset', 'user', $1, $2::jsonb)`,
      [record.user_id, JSON.stringify({ channel: "email_code" })],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
