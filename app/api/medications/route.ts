import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("medications.view")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0) return NextResponse.json({ medications: [] });
  const result = await getPool().query(
    `SELECT m.id, m.medication_name, m.prescribed_dose, m.route, m.frequency,
            m.scheduled_times, m.start_date, m.end_date, m.status,
            r.id AS resident_id, r.full_name AS resident_name
     FROM medications m JOIN residents r ON r.id = m.resident_id
     WHERE m.status = 'active'
       ${residentIds ? "AND m.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY r.full_name, m.medication_name`,
    residentIds ? [residentIds.join(",")] : []
  );
  return NextResponse.json({ medications: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("medications.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.residentId || !body.medicationName || !body.prescribedDose || !body.frequency) {
    return NextResponse.json({ error: "Resident, medication, dose, and frequency are required" }, { status: 400 });
  }
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && !residentIds.includes(body.residentId)) {
    return NextResponse.json({ error: "Resident is not assigned to your staff account" }, { status: 403 });
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO medications (
      resident_id, medication_name, prescribed_dose, route, frequency, scheduled_times,
      start_date, end_date, prescribing_professional, special_instructions, known_allergies, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, '')::date, NULLIF($8, '')::date, $9, $10, $11, $12)
    RETURNING id`,
    [body.residentId, body.medicationName, body.prescribedDose, body.route || "oral", body.frequency,
      body.scheduledTimes || "", body.startDate || "", body.endDate || "", body.prescribingProfessional || "",
      body.specialInstructions || "", body.knownAllergies || "", session.id]
  );
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
     VALUES ($1, 'created', 'medication', $2)`,
    [session.id, result.rows[0].id]
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}
