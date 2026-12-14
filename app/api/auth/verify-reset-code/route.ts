import { createHash, randomBytes } from "node:crypto";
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
  const body = (await request.json()) as { email?: string; code?: string };
  const email = body.email?.trim().toLowerCase();
  const code = body.code?.trim() ?? "";
  if (!email || !/^\d{6}$/.test(code ?? "")) {
    return NextResponse.json(
      { error: "Enter the six-digit verification code" },
      { status: 400 },
    );
  }

  const pool = getPool();
  const result = await pool.query<{ id: string; attempts: number }>(
    `SELECT id, attempts
     FROM password_reset_codes
     WHERE lower(email) = $1 AND used_at IS NULL AND expires_at > now()
     ORDER BY created_at DESC
     LIMIT 1`,
    [email],
  );
  const record = result.rows[0];
  if (!record || record.attempts >= 5) {
    return NextResponse.json(
      { error: "That code is invalid or has expired" },
      { status: 400 },
    );
  }

  const match = await pool.query(
    `SELECT 1 FROM password_reset_codes WHERE id = $1 AND code_hash = $2`,
    [record.id, hashValue(code)],
  );
  if (!match.rowCount) {
    await pool.query(
      `UPDATE password_reset_codes SET attempts = attempts + 1 WHERE id = $1`,
      [record.id],
    );
    return NextResponse.json(
      { error: "That code is invalid or has expired" },
      { status: 400 },
    );
  }

  const resetToken = randomBytes(32).toString("hex");
  await pool.query(
    `UPDATE password_reset_codes
     SET verified_at = now(), reset_token_hash = $1
     WHERE id = $2`,
    [hashValue(resetToken), record.id],
  );
  return NextResponse.json({ resetToken });
}
