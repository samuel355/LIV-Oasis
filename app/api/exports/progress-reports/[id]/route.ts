import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
const execFileAsync = promisify(execFile);
export async function GET(
  request: Request,
  context: { params: { id: string } },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("reports.export"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const ids = await getAuthorizedResidentIds(session.id, session.role);
  const values: unknown[] = [context.params.id];
  const clauses = ["p.id = $1"];
  if (ids) {
    values.push(ids);
    clauses.push(`p.resident_id = ANY($${values.length}::uuid[])`);
  }
  const result = await getPool().query(
    `SELECT p.*, r.full_name AS resident_name, u.full_name AS author_name FROM progress_reports p JOIN residents r ON r.id = p.resident_id JOIN users u ON u.id = p.updated_by WHERE ${clauses.join(" AND ")}`,
    values,
  );
  const report = result.rows[0];
  if (!report)
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  const format =
    new URL(request.url).searchParams.get("format") === "docx" ? "docx" : "pdf";
  const work = await mkdtemp(path.join(tmpdir(), "liv-progress-"));
  const output = path.join(work, `report.${format}`);
  const payload = path.join(work, "payload.json");
  try {
    await writeFile(
      payload,
      JSON.stringify({
        resident: report.resident_name,
        month: String(report.reporting_month).slice(0, 7),
        type: report.report_type,
        status: report.status,
        author: report.author_name,
        summary: report.summary,
        progress: report.progress_and_achievements,
        assessment: report.assessment_findings,
        recommendations: report.goals_and_recommendations,
      }),
    );
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-progress-report.py"),
      "unused",
      output,
      payload,
    ]);
    const file = await readFile(output);
    const contentType =
      format === "docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/pdf";
    return new NextResponse(file, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="LIV-Oasis-Progress-Report-${report.id}.${format}"`,
      },
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
