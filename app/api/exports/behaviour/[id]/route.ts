import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/date-format";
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
  const clauses = ["b.id = $1"];
  if (ids) {
    values.push(ids);
    clauses.push(`b.resident_id = ANY($${values.length}::uuid[])`);
  }
  const result = await getPool().query(
    `SELECT b.*, r.full_name AS resident_name, u.full_name AS staff_name FROM behaviour_records b JOIN residents r ON r.id = b.resident_id JOIN users u ON u.id = b.recorded_by WHERE ${clauses.join(" AND ")}`,
    values,
  );
  const record = result.rows[0];
  if (!record)
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  const format =
    new URL(request.url).searchParams.get("format") === "docx" ? "docx" : "pdf";
  const work = await mkdtemp(path.join(tmpdir(), "liv-behaviour-"));
  const output = path.join(work, `behaviour.${format}`);
  const payload = path.join(work, "payload.json");
  try {
    await writeFile(
      payload,
      JSON.stringify({
        resident: record.resident_name,
        date: formatDate(record.observed_at),
        staff: record.staff_name,
        location: record.location,
        start: record.started_at ? formatDateTime(record.started_at) : "",
        end: record.ended_at ? formatDateTime(record.ended_at) : "",
        intensity: record.intensity,
        behaviour: record.behaviour,
        antecedent: record.antecedent,
        description: record.description,
        interventions: record.interventions || record.intervention_used,
        outcome: record.outcome,
        follow_up: record.follow_up || record.follow_up_recommendations,
        additional_notes: record.additional_notes,
      }),
    );
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-behaviour.py"),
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
        "Content-Disposition": `attachment; filename="LIV-Oasis-Behaviour-${record.id}.${format}"`,
      },
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
