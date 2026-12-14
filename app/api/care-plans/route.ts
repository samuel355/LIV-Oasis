import { NextResponse } from "next/server";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

async function authorizeResident(
  sessionId: string,
  role: string,
  residentId: string,
  permission: string,
) {
  const permissions = await getUserPermissions(sessionId);
  if (!permissions.includes(permission)) return false;
  const authorized = await getAuthorizedResidentIds(sessionId, role);
  return !authorized || authorized.includes(residentId);
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("care_plans.view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const residentId = new URL(request.url).searchParams.get("residentId");
  if (!residentId)
    return NextResponse.json(
      { error: "Resident is required" },
      { status: 400 },
    );
  const authorized = await getAuthorizedResidentIds(session.id, session.role);
  if (authorized && !authorized.includes(residentId))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query(
    `SELECT cp.*, creator.full_name AS creator_name, updater.full_name AS updater_name
     FROM resident_care_plans cp
     JOIN users creator ON creator.id = cp.created_by
     JOIN users updater ON updater.id = cp.updated_by
     WHERE cp.resident_id = $1
     ORDER BY CASE WHEN cp.status = 'active' THEN 0 ELSE 1 END, cp.review_date NULLS LAST, cp.updated_at DESC`,
    [residentId],
  );
  return NextResponse.json({ carePlans: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  const residentId = body.residentId?.trim();
  if (!residentId || !body.title?.trim() || !body.effectiveFrom) {
    return NextResponse.json(
      { error: "Resident, title, and effective date are required" },
      { status: 400 },
    );
  }
  if (
    !(await authorizeResident(
      session.id,
      session.role,
      residentId,
      "care_plans.manage",
    ))
  ) {
    return NextResponse.json(
      { error: "You are not authorized to manage this resident's care plan" },
      { status: 403 },
    );
  }
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO resident_care_plans
      (resident_id, title, plan_type, effective_from, review_date, goals, support_strategies, risk_considerations, created_by, updated_by)
     VALUES ($1, $2, $3, $4::date, NULLIF($5, '')::date, $6, $7, $8, $9, $9)
     RETURNING id`,
    [
      residentId,
      body.title.trim(),
      body.planType || "support",
      body.effectiveFrom,
      body.reviewDate || "",
      body.goals || "",
      body.supportStrategies || "",
      body.riskConsiderations || "",
      session.id,
    ],
  );
  await getPool().query(
    "INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata) VALUES ($1, 'created', 'resident_care_plan', $2, $3::jsonb)",
    [
      session.id,
      result.rows[0].id,
      JSON.stringify({ residentId, title: body.title.trim() }),
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.id)
    return NextResponse.json(
      { error: "Care plan is required" },
      { status: 400 },
    );
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM resident_care_plans WHERE id = $1",
    [body.id],
  );
  if (!current.rows[0])
    return NextResponse.json({ error: "Care plan not found" }, { status: 404 });
  if (
    !(await authorizeResident(
      session.id,
      session.role,
      current.rows[0].resident_id,
      "care_plans.manage",
    ))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await getPool().query(
    `UPDATE resident_care_plans
     SET title = $2, plan_type = $3, status = $4, effective_from = $5::date,
         review_date = NULLIF($6, '')::date, goals = $7, support_strategies = $8,
         risk_considerations = $9, updated_by = $10, updated_at = now()
     WHERE id = $1`,
    [
      body.id,
      body.title?.trim(),
      body.planType || "support",
      body.status || "active",
      body.effectiveFrom,
      body.reviewDate || "",
      body.goals || "",
      body.supportStrategies || "",
      body.riskConsiderations || "",
      session.id,
    ],
  );
  await getPool().query(
    "INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata) VALUES ($1, 'updated', 'resident_care_plan', $2, $3::jsonb)",
    [
      session.id,
      body.id,
      JSON.stringify({
        residentId: current.rows[0].resident_id,
        status: body.status || "active",
      }),
    ],
  );
  return NextResponse.json({ ok: true });
}
