import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0)
    return NextResponse.json({ records: [] });
  const result = await getPool().query(
    `SELECT b.*, r.full_name AS resident_name, u.full_name AS staff_name
     FROM behaviour_records b JOIN residents r ON r.id = b.resident_id JOIN users u ON u.id = b.recorded_by
     ${residentIds ? "WHERE b.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY b.observed_at DESC LIMIT 100`,
    residentIds ? [residentIds.join(",")] : [],
  );
  return NextResponse.json({ records: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (
    !body.residentId ||
    !body.observedAt ||
    !body.behaviour ||
    typeof body.behaviour !== "string"
  ) {
    return NextResponse.json(
      { error: "Resident, date/time, and observed behaviour are required" },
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
  let recordedBy = session.id;
  if (session.role === "super_admin" && body.staffId) {
    const staff = await getPool().query(
      `SELECT u.id FROM users u JOIN roles role ON role.id = u.role_id
       WHERE u.id = $1 AND u.status = 'active' AND role.name = 'staff'`,
      [body.staffId],
    );
    if (!staff.rows[0])
      return NextResponse.json(
        { error: "Selected staff member is not active" },
        { status: 400 },
      );
    recordedBy = body.staffId;
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO behaviour_records (
      resident_id, observed_at, antecedent, behaviour, environmental_circumstances,
      staff_response, intervention_used, resident_response, outcome,
      follow_up_recommendations, recorded_by
    ) VALUES ($1, $2::timestamptz, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING id`,
    [
      body.residentId,
      body.observedAt,
      body.antecedent || "",
      body.behaviour,
      body.environmentalCircumstances || "",
      body.staffResponse || "",
      body.interventionUsed || "",
      body.residentResponse || "",
      body.outcome || "",
      body.followUpRecommendations || "",
      recordedBy,
    ],
  );
  await getPool().query(
    `UPDATE behaviour_records SET location = $2, started_at = NULLIF($3, '')::timestamptz,
      ended_at = NULLIF($4, '')::timestamptz, intensity = $5, description = $6,
      interventions = $7, follow_up = $8, additional_notes = $9 WHERE id = $1`,
    [
      result.rows[0].id,
      body.location || "",
      body.startedAt || "",
      body.endedAt || "",
      body.intensity || "Moderate",
      body.description || "",
      body.interventions || body.interventionUsed || "",
      body.followUp || body.followUpRecommendations || "",
      body.additionalNotes || "",
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM behaviour_records WHERE id = $1",
    [body.id],
  );
  if (!current.rows[0])
    return NextResponse.json(
      { error: "Behaviour record not found" },
      { status: 404 },
    );
  const ids = await getAuthorizedResidentIds(session.id, session.role);
  if (ids && !ids.includes(current.rows[0].resident_id))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let recordedBy: string | null = null;
  if (session.role === "super_admin" && body.staffId) {
    const staff = await getPool().query(
      `SELECT u.id FROM users u JOIN roles role ON role.id = u.role_id
       WHERE u.id = $1 AND u.status = 'active' AND role.name = 'staff'`,
      [body.staffId],
    );
    if (!staff.rows[0])
      return NextResponse.json(
        { error: "Selected staff member is not active" },
        { status: 400 },
      );
    recordedBy = body.staffId;
  }
  await getPool().query(
    `UPDATE behaviour_records SET observed_at = $2::timestamptz, antecedent = $3, behaviour = $4,
      location = $5, started_at = NULLIF($6, '')::timestamptz, ended_at = NULLIF($7, '')::timestamptz,
      intensity = $8, description = $9, interventions = $10, outcome = $11, follow_up = $12, additional_notes = $13
     WHERE id = $1`,
    [
      body.id,
      body.observedAt,
      body.antecedent || "",
      body.behaviour,
      body.location || "",
      body.startedAt || "",
      body.endedAt || "",
      body.intensity || "Moderate",
      body.description || "",
      body.interventions || "",
      body.outcome || "",
      body.followUp || "",
      body.additionalNotes || "",
    ],
  );
  if (recordedBy)
    await getPool().query(
      "UPDATE behaviour_records SET recorded_by = $2 WHERE id = $1",
      [body.id, recordedBy],
    );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM behaviour_records WHERE id = $1",
    [id],
  );
  if (!current.rows[0])
    return NextResponse.json(
      { error: "Behaviour record not found" },
      { status: 404 },
    );
  const ids = await getAuthorizedResidentIds(session.id, session.role);
  if (ids && !ids.includes(current.rows[0].resident_id))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await getPool().query("DELETE FROM behaviour_records WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
