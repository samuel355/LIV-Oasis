import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

function normalizeScheduledTimes(value: unknown) {
  const values = (Array.isArray(value) ? value : String(value ?? "").split(","))
    .map((time) => String(time).trim())
    .filter(Boolean);
  if (!values.length) return [];
  if (values.some((time) => !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))
    return null;
  return [...new Set(values)].sort();
}

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("medications.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0)
    return NextResponse.json({ medications: [] });
  const result = await getPool().query(
    `SELECT m.id, m.medication_name, m.prescribed_dose, m.route, m.frequency,
            m.scheduled_times, m.start_date, m.end_date, m.status,
            r.id AS resident_id, r.full_name AS resident_name
     FROM medications m JOIN residents r ON r.id = m.resident_id
     WHERE m.status = 'active'
       ${residentIds ? "AND m.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY r.full_name, m.medication_name`,
    residentIds ? [residentIds.join(",")] : [],
  );
  return NextResponse.json({ medications: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("medications.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, unknown>;
  const scheduledTimes = normalizeScheduledTimes(body.scheduledTimes);
  const residentId = String(body.residentId ?? "");
  const medicationName = String(body.medicationName ?? "");
  const prescribedDose = String(body.prescribedDose ?? "");
  const frequency = String(body.frequency ?? "");
  const startDate = String(body.startDate ?? "");
  if (
    !residentId ||
    !medicationName ||
    !prescribedDose ||
    !frequency ||
    !startDate
  ) {
    return NextResponse.json(
      {
        error:
          "Resident, medication, dose, frequency, start date, and at least one valid scheduled time are required",
      },
      { status: 400 },
    );
  }
  if (!scheduledTimes) {
    return NextResponse.json(
      {
        error:
          "Scheduled times must use 24-hour HH:MM format, for example 08:00, 14:00, 20:00",
      },
      { status: 400 },
    );
  }
  if (!scheduledTimes.length) {
    return NextResponse.json(
      { error: "At least one scheduled time is required" },
      { status: 400 },
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  if (startDate < today) {
    return NextResponse.json(
      { error: "Medication schedules can only start today or in the future" },
      { status: 400 },
    );
  }
  const endDate = String(body.endDate || "");
  if (endDate && endDate < startDate) {
    return NextResponse.json(
      { error: "End date cannot be before the start date" },
      { status: 400 },
    );
  }
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && !residentIds.includes(residentId)) {
    return NextResponse.json(
      { error: "Resident is not assigned to your staff account" },
      { status: 403 },
    );
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO medications (
      resident_id, medication_name, prescribed_dose, route, frequency, scheduled_times,
      start_date, end_date, prescribing_professional, special_instructions, known_allergies, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, '')::date, NULLIF($8, '')::date, $9, $10, $11, $12)
    RETURNING id`,
    [
      residentId,
      medicationName,
      prescribedDose,
      String(body.route || "oral"),
      frequency,
      scheduledTimes.join(","),
      startDate,
      endDate,
      String(body.prescribingProfessional || ""),
      String(body.specialInstructions || ""),
      String(body.knownAllergies || ""),
      session.id,
    ],
  );
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
     VALUES ($1, 'created', 'medication', $2)`,
    [session.id, result.rows[0].id],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}
