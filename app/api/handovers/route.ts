import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("handovers.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query(
    `SELECT h.id, h.shift_date, h.shift_type, h.residents_attention,
            h.health_concerns, h.medication_concerns, h.behavioural_concerns,
            h.outstanding_tasks, h.status, h.created_at,
            out_user.full_name AS outgoing_staff,
            in_user.full_name AS incoming_staff
     FROM shift_handover_notes h
     JOIN users out_user ON out_user.id = h.outgoing_staff_id
     LEFT JOIN users in_user ON in_user.id = h.incoming_staff_id
     ORDER BY h.shift_date DESC, h.created_at DESC LIMIT 100`,
  );
  return NextResponse.json({ handovers: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("handovers.create"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.shiftType)
    return NextResponse.json(
      { error: "Shift type is required" },
      { status: 400 },
    );
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO shift_handover_notes (
      facility_id, shift_date, shift_type, outgoing_staff_id, incoming_staff_id,
      residents_attention, health_concerns, medication_concerns, behavioural_concerns,
      upcoming_appointments, outstanding_tasks, incidents_follow_up,
      general_instructions
    ) VALUES (NULLIF($1, '')::uuid, COALESCE(NULLIF($2, '')::date, current_date), $3, $4,
      NULLIF($5, '')::uuid, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING id`,
    [
      body.facilityId || "",
      body.shiftDate || "",
      body.shiftType,
      session.id,
      body.incomingStaffId || "",
      body.residentsAttention || "",
      body.healthConcerns || "",
      body.medicationConcerns || "",
      body.behaviouralConcerns || "",
      body.upcomingAppointments || "",
      body.outstandingTasks || "",
      body.incidentsFollowUp || "",
      body.generalInstructions || "",
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("handovers.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as { id?: string };
  if (!body.id)
    return NextResponse.json(
      { error: "Handover id is required" },
      { status: 400 },
    );
  await getPool().query(
    "UPDATE shift_handover_notes SET status = 'acknowledged', acknowledged_at = now(), incoming_staff_id = COALESCE(incoming_staff_id, $1) WHERE id = $2",
    [session.id, body.id],
  );
  return NextResponse.json({ ok: true });
}
