import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getAuthorizedResidentIds } from "@/lib/access";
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
  const authorizedResidentIds = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  const values: unknown[] = [context.params.id];
  const clauses = ["i.id = $1"];
  if (authorizedResidentIds) {
    values.push(authorizedResidentIds);
    clauses.push(`i.resident_id = ANY($${values.length}::uuid[])`);
  }
  const result = await getPool().query(
    `SELECT i.*, r.full_name AS resident_name, r.resident_number, r.date_of_birth AS resident_birthdate, u.full_name AS staff_name FROM incident_reports i LEFT JOIN residents r ON r.id = i.resident_id JOIN users u ON u.id = i.reporting_user_id WHERE ${clauses.join(" AND ")}`,
    values,
  );
  const incident = result.rows[0];
  if (!incident)
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  const work = await mkdtemp(path.join(tmpdir(), "ocs-incident-"));
  const output = path.join(work, "ocs-incident.pdf");
  const payloadPath = path.join(work, "payload.json");
  try {
    await writeFile(
      payloadPath,
      JSON.stringify({
        incidentReference: incident.incident_reference,
        resident: incident.resident_name,
        residentNumber: incident.resident_number,
        birthdate: incident.resident_birthdate
          ? formatDate(incident.resident_birthdate)
          : "",
        agencyProgram: incident.agency_program || "Oasis Care Services",
        positionTitle: incident.position_title || "",
        witnesses: incident.witnesses || "",
        staff: incident.staff_name,
        date: formatDate(incident.occurred_at),
        time: formatDateTime(incident.occurred_at),
        location: incident.location,
        category: incident.category,
        incidentTypes: incident.incident_types || [],
        otherIncidentType: incident.other_incident_type,
        description: incident.description,
        actions: incident.immediate_actions,
        medicalIntervention: incident.medical_intervention,
        followUp: incident.follow_up_actions,
        peopleNotified: incident.people_notified,
        contactedParties: incident.contacted_parties || [],
        outcome: incident.outcome,
        workerName: incident.worker_name,
        workerSignature: incident.worker_signature,
        workerSignatureDate: incident.worker_signature_date,
        supervisorName: incident.supervisor_name,
        supervisorSignature: incident.supervisor_signature,
        supervisorSignatureDate: incident.supervisor_signature_date,
        recommendations: incident.recommendations,
        policyRecommendations: incident.policy_recommendations,
        submittedAt: formatDateTime(new Date()),
      }),
    );
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-incident.py"),
      path.join(process.cwd(), "Incident report.pdf"),
      output,
      payloadPath,
    ]);
    const file = await readFile(output);
    const disposition =
      new URL(request.url).searchParams.get("view") === "1"
        ? "inline"
        : "attachment";
    const filename = `Oasis-Care-Services-Incident-${String(incident.incident_reference || "Report").replace(/[^a-zA-Z0-9_-]+/g, "-")}.pdf`;
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${filename}"`,
      },
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
