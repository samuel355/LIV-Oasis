import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("health.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0)
    return NextResponse.json({ appointments: [] });
  const result = await getPool().query(
    `SELECT a.id, a.appointment_type, a.appointment_at, a.provider_name, a.location,
            a.notes, a.follow_up_required, a.status, r.full_name AS resident_name
     FROM appointments a JOIN residents r ON r.id = a.resident_id
     ${residentIds ? "WHERE a.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY a.appointment_at ASC LIMIT 100`,
    residentIds ? [residentIds.join(",")] : [],
  );
  return NextResponse.json({ appointments: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("health.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (
    !body.residentId ||
    !body.appointmentType ||
    !body.appointmentAt ||
    !body.providerName
  ) {
    return NextResponse.json(
      { error: "Resident, type, date/time, and provider are required" },
      { status: 400 },
    );
  }
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && !residentIds.includes(body.residentId)) {
    return NextResponse.json(
      { error: "Resident is not assigned to your staff account" },
      { status: 403 },
    );
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO appointments (
      resident_id, appointment_type, appointment_at, provider_name, location, notes,
      follow_up_required, created_by
    ) VALUES ($1, $2, $3::timestamptz, $4, $5, $6, $7, $8) RETURNING id`,
    [
      body.residentId,
      body.appointmentType,
      body.appointmentAt,
      body.providerName,
      body.location || "",
      body.notes || "",
      body.followUpRequired === "true",
      session.id,
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}
