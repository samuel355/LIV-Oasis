import { createHash, randomBytes, randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { sendEmail } from "@/lib/email";

function hashValue(value: string) {
  return createHash("sha256")
    .update(
      `${value}:${process.env.RESET_TOKEN_SECRET ?? process.env.JWT_ACCESS_SECRET ?? "development-only-secret"}`,
    )
    .digest("hex");
}

export async function POST(request: Request) {
  const body = (await request.json()) as { email?: string };
  const email = body.email?.trim().toLowerCase();
  if (!email)
    return NextResponse.json(
      { error: "Enter your email address" },
      { status: 400 },
    );

  const pool = getPool();
  const result = await pool.query<{ id: string; full_name: string }>(
    `SELECT id, full_name FROM users WHERE lower(email) = $1 AND status = 'active'`,
    [email],
  );
  if (!result.rows[0]) {
    return NextResponse.json({
      message:
        "If an active account exists, a verification code has been sent.",
    });
  }

  const code = String(randomInt(100000, 1000000));
  await pool.query(
    `UPDATE password_reset_codes SET used_at = now()
     WHERE lower(email) = $1 AND used_at IS NULL`,
    [email],
  );
  await pool.query(
    `INSERT INTO password_reset_codes (user_id, email, code_hash, expires_at)
     VALUES ($1, $2, $3, now() + interval '10 minutes')`,
    [result.rows[0].id, email, hashValue(code)],
  );

  try {
    await sendEmail({
      to: email,
      subject: "Your LIV Oasis password reset code",
      text: `Hello ${result.rows[0].full_name},\n\nYour LIV Oasis password reset code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, you can ignore this email.`,
      html: `<p>Hello ${result.rows[0].full_name},</p><p>Your LIV Oasis password reset code is <strong>${code}</strong>. It expires in 10 minutes.</p><p>If you did not request this, you can ignore this email.</p>`,
    });
  } catch (error) {
    console.error("Unable to send password reset email", error);
    await pool.query(
      `UPDATE password_reset_codes SET used_at = now()
       WHERE lower(email) = $1 AND used_at IS NULL`,
      [email],
    );
    return NextResponse.json(
      {
        error:
          "Password reset email could not be sent. Contact your administrator.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    message: "If an active account exists, a verification code has been sent.",
  });
}
