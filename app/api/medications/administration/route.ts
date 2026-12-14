import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (
    !permissions.includes("medications.view") &&
    !permissions.includes("medications.administer")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  if (!start || !end)
    return NextResponse.json(
      { error: "Date range is required" },
      { status: 400 },
    );
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0)
    return NextResponse.json({ administrations: [] });
  const result = await getPool().query(
    `SELECT a.id, a.medication_id, a.resident_id, a.scheduled_time, a.actual_time,
            a.status, a.refusal_reason, a.outcome_notes, a.admin_initials, a.created_at,
            u.full_name AS staff_name,
            m.medication_name, m.prescribed_dose, m.route,
            r.full_name AS resident_name
     FROM medication_administration a
     JOIN medications m ON m.id = a.medication_id
     JOIN residents r ON r.id = a.resident_id
     JOIN users u ON u.id = a.staff_user_id
     WHERE a.scheduled_time >= $1::timestamptz
       AND a.scheduled_time < $2::timestamptz
       ${residentIds ? "AND a.resident_id = ANY(string_to_array($3, ',')::uuid[])" : ""}
     ORDER BY a.scheduled_time`,
    residentIds ? [start, end, residentIds.join(",")] : [start, end],
  );
  return NextResponse.json({ administrations: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (
    !permissions.includes("medications.administer") &&
    !permissions.includes("medications.manage")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await request.json()) as {
    medicationId?: string;
    residentId?: string;
    scheduledTime?: string;
    status?: string;
    refusalReason?: string;
    outcomeNotes?: string;
    adminInitials?: string;
  };
  if (
    !body.medicationId ||
    !body.residentId ||
    !body.scheduledTime ||
    !body.status
  ) {
    return NextResponse.json(
      {
        error: "Medication, resident, scheduled time, and status are required",
      },
      { status: 400 },
    );
  }
  const allowedStatuses = [
    "administered",
    "refused",
    "withheld",
    "missed",
    "unavailable",
    "not_applicable",
  ];
  if (!allowedStatuses.includes(body.status))
    return NextResponse.json(
      { error: "Invalid administration status" },
      { status: 400 },
    );
  const adminInitials = body.adminInitials?.trim().toUpperCase();
  if (
    body.status === "administered" &&
    (!adminInitials || !/^[A-Z]{2,6}$/.test(adminInitials))
  ) {
    return NextResponse.json(
      { error: "Enter 2 to 6 uppercase initials before recording this dose" },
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
  const medication = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM medications WHERE id = $1 AND status = 'active'",
    [body.medicationId],
  );
  if (
    !medication.rowCount ||
    medication.rows[0].resident_id !== body.residentId
  ) {
    return NextResponse.json(
      { error: "Medication is not available for this resident" },
      { status: 400 },
    );
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO medication_administration
       (medication_id, resident_id, staff_user_id, scheduled_time, actual_time, status, refusal_reason, outcome_notes, admin_initials)
     VALUES ($1, $2, $3, $4, CASE WHEN $5 = 'administered' THEN now() ELSE NULL END, $5, $6, NULL, $7)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      body.medicationId,
      body.residentId,
      session.id,
      body.scheduledTime,
      body.status,
      body.refusalReason || null,
      adminInitials || null,
    ],
  );
  let administrationId = result.rows[0]?.id;
  if (!result.rowCount) {
    const updated = await getPool().query<{ id: string }>(
      `UPDATE medication_administration
       SET staff_user_id = $1, actual_time = CASE WHEN $2 = 'administered' THEN now() ELSE NULL END,
           status = $2, refusal_reason = $3, outcome_notes = NULL, admin_initials = $4
       WHERE medication_id = $5 AND resident_id = $6 AND scheduled_time = $7
       RETURNING id`,
      [
        session.id,
        body.status,
        body.refusalReason || null,
        adminInitials || null,
        body.medicationId,
        body.residentId,
        body.scheduledTime,
      ],
    );
    administrationId = updated.rows[0]?.id;
  }
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, $2, 'medication_administration', $3, $4::jsonb)`,
    [
      session.id,
      result.rowCount ? "created" : "updated",
      administrationId,
      JSON.stringify({
        medicationId: body.medicationId,
        residentId: body.residentId,
        scheduledTime: body.scheduledTime,
        status: body.status,
        adminInitials: adminInitials || null,
      }),
    ],
  );
  return NextResponse.json(
    { id: administrationId },
    { status: result.rowCount ? 201 : 200 },
  );
}
