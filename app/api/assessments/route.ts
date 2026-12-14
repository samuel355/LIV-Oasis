import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

async function authorizeResident(
  sessionId: string,
  role: string,
  residentId: string,
) {
  const ids = await getAuthorizedResidentIds(sessionId, role);
  return !ids || ids.includes(residentId);
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const residentId = new URL(request.url).searchParams.get("residentId");
  if (
    !residentId ||
    !(await authorizeResident(session.id, session.role, residentId))
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query(
    `SELECT a.*, creator.full_name AS creator_name
     FROM resident_assessments a LEFT JOIN users creator ON creator.id = a.created_by
     WHERE a.resident_id = $1 ORDER BY a.period_start DESC, a.created_at DESC`,
    [residentId],
  );
  return NextResponse.json({ assessments: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (
    !body.residentId ||
    !body.periodStart ||
    !body.periodEnd ||
    !body.title?.trim()
  )
    return NextResponse.json(
      { error: "Resident, period, and title are required" },
      { status: 400 },
    );
  if (!(await authorizeResident(session.id, session.role, body.residentId)))
    return NextResponse.json(
      { error: "Resident is not assigned to your staff account" },
      { status: 403 },
    );
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO resident_assessments
      (resident_id, period_type, period_start, period_end, assessment_type, title, overall_summary, strengths,
       health_wellbeing, daily_living, communication, behaviour_emotional, safety_risks,
       community_participation, progress_toward_goals, recommendations, next_review_date, created_by, updated_by)
     VALUES ($1, $2, $3::date, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NULLIF($17, '')::date, $18, $18)
     RETURNING id`,
    [
      body.residentId,
      body.periodType || "custom",
      body.periodStart,
      body.periodEnd,
      body.assessmentType || "comprehensive",
      body.title.trim(),
      body.overallSummary || "",
      body.strengths || "",
      body.healthWellbeing || "",
      body.dailyLiving || "",
      body.communication || "",
      body.behaviourEmotional || "",
      body.safetyRisks || "",
      body.communityParticipation || "",
      body.progressTowardGoals || "",
      body.recommendations || "",
      body.nextReviewDate || "",
      session.id,
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.id || !body.title?.trim())
    return NextResponse.json(
      { error: "Assessment and title are required" },
      { status: 400 },
    );
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM resident_assessments WHERE id = $1",
    [body.id],
  );
  if (
    !current.rows[0] ||
    !(await authorizeResident(
      session.id,
      session.role,
      current.rows[0].resident_id,
    ))
  )
    return NextResponse.json(
      { error: "Assessment not found" },
      { status: 404 },
    );
  await getPool().query(
    `UPDATE resident_assessments SET period_type=$2, period_start=$3::date, period_end=$4::date,
      assessment_type=$5, title=$6, overall_summary=$7, strengths=$8, health_wellbeing=$9, daily_living=$10,
      communication=$11, behaviour_emotional=$12, safety_risks=$13, community_participation=$14,
      progress_toward_goals=$15, recommendations=$16, next_review_date=NULLIF($17, '')::date,
      updated_by=$18, updated_at=now() WHERE id=$1`,
    [
      body.id,
      body.periodType || "custom",
      body.periodStart,
      body.periodEnd,
      body.assessmentType || "comprehensive",
      body.title.trim(),
      body.overallSummary || "",
      body.strengths || "",
      body.healthWellbeing || "",
      body.dailyLiving || "",
      body.communication || "",
      body.behaviourEmotional || "",
      body.safetyRisks || "",
      body.communityParticipation || "",
      body.progressTowardGoals || "",
      body.recommendations || "",
      body.nextReviewDate || "",
      session.id,
    ],
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (
    !["super_admin", "administrator", "institution_admin"].includes(
      session.role,
    )
  )
    return NextResponse.json(
      { error: "Only administrators can delete assessments" },
      { status: 403 },
    );
  const id = new URL(request.url).searchParams.get("id");
  if (!id)
    return NextResponse.json(
      { error: "Assessment is required" },
      { status: 400 },
    );
  await getPool().query("DELETE FROM resident_assessments WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
