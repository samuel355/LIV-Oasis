import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getPool } from "@/lib/db";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const residentId = params.get("residentId");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0) return NextResponse.json({ logs: [] });

  const values: string[] = [];
  const clauses = ["1 = 1"];
  if (residentId) {
    values.push(residentId);
    clauses.push(`l.resident_id = $${values.length}`);
  }
  if (residentIds) {
    values.push(residentIds.join(","));
    clauses.push(`l.resident_id = ANY(string_to_array($${values.length}, ',')::uuid[])`);
  }
  const result = await getPool().query(
    `SELECT l.id, l.entry_date, l.entry_time, l.shift, l.status,
            l.general_presentation, l.mood, l.activities, l.additional_notes,
            r.full_name AS resident_name, u.full_name AS staff_name
     FROM daily_care_logs l
     JOIN residents r ON r.id = l.resident_id
     JOIN users u ON u.id = l.staff_user_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY l.entry_date DESC, l.entry_time DESC
     LIMIT 100`,
    values
  );
  return NextResponse.json({ logs: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("care_logs.create")) {
    return NextResponse.json({ error: "You do not have permission to create care logs" }, { status: 403 });
  }
  const body = (await request.json()) as Record<string, string>;
  if (!body.residentId || !body.shift) {
    return NextResponse.json({ error: "Resident and shift are required" }, { status: 400 });
  }
  try {
    const resident = await getPool().query<{ facility_id: string | null }>(
      "SELECT facility_id FROM residents WHERE id = $1 AND status != 'discharged'",
      [body.residentId]
    );
    if (!resident.rows[0]) return NextResponse.json({ error: "Resident not found" }, { status: 404 });
    const residentIds = await getAuthorizedResidentIds(session.id, session.role);
    if (residentIds && !residentIds.includes(body.residentId)) {
      return NextResponse.json({ error: "Resident is not assigned to your staff account" }, { status: 403 });
    }
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO daily_care_logs (
        resident_id, staff_user_id, facility_id, entry_date, entry_time, shift, status,
        general_presentation, mood, physical_wellbeing, personal_hygiene,
        meals_nutrition, fluid_intake, activities, community_outings,
        social_interactions, sleep_observations, health_observations,
        behavioural_observations, support_provided, support_outcome, additional_notes
      ) VALUES ($1, $2, $3, COALESCE(NULLIF($4, '')::date, current_date),
        COALESCE(NULLIF($5, '')::time, localtime), $6, $7, $8, $9, $10, $11,
        $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
      RETURNING id`,
      [
        body.residentId, session.id, resident.rows[0].facility_id, body.entryDate ?? "",
        body.entryTime ?? "", body.shift, body.status === "submitted" ? "submitted" : "draft",
        body.generalPresentation ?? "", body.mood ?? "", body.physicalWellbeing ?? "",
        body.personalHygiene ?? "", body.mealsNutrition ?? "", body.fluidIntake ?? "",
        body.activities ?? "", body.communityOutings ?? "", body.socialInteractions ?? "",
        body.sleepObservations ?? "", body.healthObservations ?? "", body.behaviouralObservations ?? "",
        body.supportProvided ?? "", body.supportOutcome ?? "", body.additionalNotes ?? ""
      ]
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
       VALUES ($1, 'created', 'daily_care_log', $2)`,
      [session.id, result.rows[0].id]
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  } catch (error) {
    console.error("Care log creation failed", error);
    return NextResponse.json({ error: "Unable to create care log" }, { status: 500 });
  }
}
