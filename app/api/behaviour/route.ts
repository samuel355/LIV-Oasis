import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.view")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0) return NextResponse.json({ records: [] });
  const result = await getPool().query(
    `SELECT b.id, b.observed_at, b.antecedent, b.behaviour, b.intervention_used,
            b.resident_response, b.outcome, r.full_name AS resident_name
     FROM behaviour_records b JOIN residents r ON r.id = b.resident_id
     ${residentIds ? "WHERE b.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY b.observed_at DESC LIMIT 100`,
    residentIds ? [residentIds.join(",")] : []
  );
  return NextResponse.json({ records: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("behaviour.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.residentId || !body.observedAt || !body.behaviour) {
    return NextResponse.json({ error: "Resident, date/time, and observed behaviour are required" }, { status: 400 });
  }
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && !residentIds.includes(body.residentId)) {
    return NextResponse.json({ error: "Resident is not assigned to your staff account" }, { status: 403 });
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO behaviour_records (
      resident_id, observed_at, antecedent, behaviour, environmental_circumstances,
      staff_response, intervention_used, resident_response, outcome,
      follow_up_recommendations, recorded_by
    ) VALUES ($1, $2::timestamptz, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING id`,
    [body.residentId, body.observedAt, body.antecedent || "", body.behaviour,
      body.environmentalCircumstances || "", body.staffResponse || "", body.interventionUsed || "",
      body.residentResponse || "", body.outcome || "", body.followUpRecommendations || "", session.id]
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}
