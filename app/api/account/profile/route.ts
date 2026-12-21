import { NextResponse } from "next/server";
import { createSession, getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidPhoneNumber } from "@/lib/validation";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
  const firstName = body.firstName?.trim();
  const lastName = body.lastName?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!firstName || !lastName || !email) {
    return NextResponse.json(
      { error: "First name, last name, and email are required" },
      { status: 400 },
    );
  }
  if (!isValidPhoneNumber(body.phone)) {
    return NextResponse.json(
      { error: "Phone number may contain only numbers and phone punctuation" },
      { status: 400 },
    );
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const fullName = `${firstName} ${lastName}`;
    await client.query(
      `UPDATE users
       SET first_name = $1, last_name = $2, full_name = $3, email = $4, updated_at = now()
       WHERE id = $5`,
      [firstName, lastName, fullName, email, session.id],
    );
    await client.query(
      `INSERT INTO staff_records (user_id, phone, address)
       VALUES ($1, NULLIF($2, ''), NULLIF($3, ''))
       ON CONFLICT (user_id) DO UPDATE
       SET phone = EXCLUDED.phone, address = EXCLUDED.address`,
      [session.id, body.phone?.trim() ?? "", body.address?.trim() ?? ""],
    );
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'updated', 'user', $1, $2::jsonb)`,
      [
        session.id,
        JSON.stringify({ fields: ["name", "email", "phone", "address"] }),
      ],
    );
    await client.query("COMMIT");
    await createSession({
      id: session.id,
      email,
      fullName,
      role: session.role,
      institutionId: session.institutionId,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return NextResponse.json(
        { error: "That email is already in use" },
        { status: 409 },
      );
    }
    console.error("Profile update failed", error);
    return NextResponse.json(
      { error: "Unable to update profile" },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}
