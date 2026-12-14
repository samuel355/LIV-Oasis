import { NextResponse } from "next/server";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

async function getAccess(
  sessionId: string,
  role: string,
  residentId: string,
  permission: string,
) {
  if (!(await getUserPermissions(sessionId)).includes(permission)) return false;
  const ids = await getAuthorizedResidentIds(sessionId, role);
  return !ids || ids.includes(residentId);
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("progress_reports.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentId = new URL(request.url).searchParams.get("residentId");
  const ids = await getAuthorizedResidentIds(session.id, session.role);
  const values: unknown[] = [];
  const clauses: string[] = [];
  if (residentId) {
    values.push(residentId);
    clauses.push(`p.resident_id = $${values.length}`);
  }
  if (ids) {
    values.push(ids);
    clauses.push(`p.resident_id = ANY($${values.length}::uuid[])`);
  }
  const result = await getPool().query(
    `SELECT p.*, r.full_name AS resident_name, r.resident_number, u.full_name AS author_name
     FROM progress_reports p JOIN residents r ON r.id = p.resident_id JOIN users u ON u.id = p.updated_by
     ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
     ORDER BY p.reporting_month DESC, p.updated_at DESC`,
    values,
  );
  return NextResponse.json({ reports: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.residentId || !body.reportingMonth || !body.title?.trim())
    return NextResponse.json(
      { error: "Resident, reporting month, and title are required" },
      { status: 400 },
    );
  if (
    !(await getAccess(
      session.id,
      session.role,
      body.residentId,
      "progress_reports.manage",
    ))
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO progress_reports
      (resident_id, report_type, reporting_month, title, summary, progress_and_achievements, goals_and_recommendations, assessment_findings, next_review_date, status, created_by, updated_by)
     VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8, NULLIF($9, '')::date, $10, $11, $11)
     RETURNING id`,
    [
      body.residentId,
      body.reportType || "monthly_progress",
      `${body.reportingMonth}-01`,
      body.title.trim(),
      body.summary || "",
      body.progressAndAchievements || "",
      body.goalsAndRecommendations || "",
      body.assessmentFindings || "",
      body.nextReviewDate || "",
      body.status || "draft",
      session.id,
    ],
  );
  await getPool().query(
    "INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata) VALUES ($1, 'created', 'progress_report', $2, $3::jsonb)",
    [
      session.id,
      result.rows[0].id,
      JSON.stringify({ residentId: body.residentId }),
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM progress_reports WHERE id = $1",
    [body.id],
  );
  if (!current.rows[0])
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  if (
    !(await getAccess(
      session.id,
      session.role,
      current.rows[0].resident_id,
      "progress_reports.manage",
    ))
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await getPool().query(
    `UPDATE progress_reports SET report_type = $2, reporting_month = $3::date, title = $4, summary = $5,
      progress_and_achievements = $6, goals_and_recommendations = $7, assessment_findings = $8,
      next_review_date = NULLIF($9, '')::date, status = $10, updated_by = $11, updated_at = now() WHERE id = $1`,
    [
      body.id,
      body.reportType || "monthly_progress",
      `${body.reportingMonth}-01`,
      body.title?.trim(),
      body.summary || "",
      body.progressAndAchievements || "",
      body.goalsAndRecommendations || "",
      body.assessmentFindings || "",
      body.nextReviewDate || "",
      body.status || "draft",
      session.id,
    ],
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  const current = await getPool().query<{ resident_id: string }>(
    "SELECT resident_id FROM progress_reports WHERE id = $1",
    [id],
  );
  if (!current.rows[0])
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  if (
    !(await getAccess(
      session.id,
      session.role,
      current.rows[0].resident_id,
      "progress_reports.manage",
    ))
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await getPool().query("DELETE FROM progress_reports WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
