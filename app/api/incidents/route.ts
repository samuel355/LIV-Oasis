import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { hasRichTextContent, sanitizeRichText } from "@/lib/rich-text";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("incidents.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0)
    return NextResponse.json({ incidents: [] });
  const result = await getPool().query(
    `SELECT i.id, i.incident_reference, i.occurred_at, i.category, i.location, i.status,
            i.description, r.full_name AS resident_name, u.full_name AS reporter_name
     FROM incident_reports i
     LEFT JOIN residents r ON r.id = i.resident_id
     JOIN users u ON u.id = i.reporting_user_id
     ${residentIds ? "WHERE i.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY i.occurred_at DESC LIMIT 100`,
    residentIds ? [residentIds.join(",")] : [],
  );
  return NextResponse.json({ incidents: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("incidents.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string | string[]>;
  const residentId = typeof body.residentId === "string" ? body.residentId : "";
  const incidentTypes = Array.isArray(body.incidentTypes)
    ? body.incidentTypes
    : [];
  const contactedParties = Array.isArray(body.contactedParties)
    ? body.contactedParties
    : [];
  const description = sanitizeRichText(
    `${body.descriptionTime ? `Time: ${body.descriptionTime}<br/>` : ""}${String(body.description || "")}`,
  );
  if (!body.category || !hasRichTextContent(description) || !body.occurredAt) {
    return NextResponse.json(
      { error: "Category, date/time, and description are required" },
      { status: 400 },
    );
  }
  if (residentId) {
    const residentIds = await getAuthorizedResidentIds(
      session.id,
      session.role,
    );
    if (residentIds && !residentIds.includes(residentId)) {
      return NextResponse.json(
        { error: "Resident is not assigned to your staff account" },
        { status: 403 },
      );
    }
  }
  const reference = `INC-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}-${Math.floor(Math.random() * 900 + 100)}`;
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO incident_reports (
      incident_reference, resident_id, occurred_at, location, category, description,
      events_leading_up, immediate_actions, medical_intervention, people_notified,
      outcome, follow_up_actions, incident_types, other_incident_type, contacted_parties,
      worker_name, worker_signature, worker_signature_date,
      supervisor_name, supervisor_signature, supervisor_signature_date,
      recommendations, policy_recommendations, agency_program, position_title,
      witnesses, status, reporting_user_id
    ) VALUES ($1, NULLIF($2, '')::uuid, $3::timestamptz, $4, $5, $6, $7, $8, $9, $10, $11, $12,
      $13::text[], NULLIF($14, ''), $15::text[], NULLIF($16, ''), NULLIF($17, ''), NULLIF($18, '')::date,
      NULLIF($19, ''), NULLIF($20, ''), NULLIF($21, '' )::date, NULLIF($22, ''), NULLIF($23, ''),
      NULLIF($24, ''), NULLIF($25, ''), NULLIF($26, ''), 'submitted', $27)
    RETURNING id`,
    [
      reference,
      residentId,
      body.occurredAt,
      body.location || "",
      body.category,
      description,
      body.eventsLeadingUp || "",
      body.immediateActions || "",
      body.medicalIntervention || "",
      body.peopleNotified || "",
      body.outcome || "",
      body.followUpActions || "",
      incidentTypes,
      body.otherIncidentType || "",
      contactedParties,
      body.workerName || "",
      body.workerSignature || "",
      body.workerSignatureDate || "",
      body.supervisorName || "",
      body.supervisorSignature || "",
      body.supervisorSignatureDate || "",
      body.recommendations || "",
      body.policyRecommendations || "",
      body.agencyProgram || "",
      body.positionTitle || "",
      body.witnesses || "",
      session.id,
    ],
  );
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, 'created', 'incident', $2, $3::jsonb)`,
    [session.id, result.rows[0].id, JSON.stringify({ reference })],
  );
  return NextResponse.json(
    { id: result.rows[0].id, reference },
    { status: 201 },
  );
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("incidents.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string | string[]>;
  const residentId = typeof body.residentId === "string" ? body.residentId : "";
  const incidentTypes = Array.isArray(body.incidentTypes)
    ? body.incidentTypes
    : [];
  const contactedParties = Array.isArray(body.contactedParties)
    ? body.contactedParties
    : [];
  const description = sanitizeRichText(
    `${body.descriptionTime ? `Time: ${body.descriptionTime}<br/>` : ""}${String(body.description || "")}`,
  );
  if (
    !body.id ||
    !body.category ||
    !hasRichTextContent(description) ||
    !body.occurredAt
  ) {
    return NextResponse.json(
      { error: "Incident, category, date/time, and description are required" },
      { status: 400 },
    );
  }
  const current = await getPool().query<{ resident_id: string | null }>(
    "SELECT resident_id FROM incident_reports WHERE id = $1",
    [body.id],
  );
  if (!current.rows[0])
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (
    residentIds &&
    current.rows[0].resident_id &&
    !residentIds.includes(current.rows[0].resident_id)
  ) {
    return NextResponse.json(
      { error: "Incident is not assigned to your staff account" },
      { status: 403 },
    );
  }
  await getPool().query(
    `UPDATE incident_reports
     SET resident_id = NULLIF($2, '')::uuid, occurred_at = $3::timestamptz, location = $4,
         category = $5, description = $6, immediate_actions = $7, medical_intervention = $8,
         people_notified = $9, follow_up_actions = $10, incident_types = $11,
         other_incident_type = NULLIF($12, ''), contacted_parties = $13,
         worker_name = NULLIF($14, ''), worker_signature = NULLIF($15, ''),
         worker_signature_date = NULLIF($16, '')::date, supervisor_name = NULLIF($17, ''),
         supervisor_signature = NULLIF($18, ''), supervisor_signature_date = NULLIF($19, ''),
         recommendations = NULLIF($20, ''), policy_recommendations = NULLIF($21, ''),
         agency_program = NULLIF($22, ''), position_title = NULLIF($23, ''),
         witnesses = NULLIF($24, ''), updated_at = now()
     WHERE id = $1`,
    [
      body.id,
      residentId,
      body.occurredAt,
      body.location || "",
      body.category,
      description,
      body.immediateActions || "",
      body.medicalIntervention || "",
      body.peopleNotified || "",
      body.followUpActions || "",
      incidentTypes,
      body.otherIncidentType || "",
      contactedParties,
      body.workerName || "",
      body.workerSignature || "",
      body.workerSignatureDate || "",
      body.supervisorName || "",
      body.supervisorSignature || "",
      body.supervisorSignatureDate || "",
      body.recommendations || "",
      body.policyRecommendations || "",
      body.agencyProgram || "",
      body.positionTitle || "",
      body.witnesses || "",
    ],
  );
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, 'updated', 'incident', $2, $3::jsonb)`,
    [
      session.id,
      body.id,
      JSON.stringify({
        fields: [
          "resident",
          "occurred_at",
          "location",
          "category",
          "description",
          "actions",
        ],
      }),
    ],
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("incidents.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as { id?: string };
  if (!body.id)
    return NextResponse.json(
      { error: "Incident is required" },
      { status: 400 },
    );
  const current = await getPool().query<{
    resident_id: string | null;
    incident_reference: string;
  }>(
    "SELECT resident_id, incident_reference FROM incident_reports WHERE id = $1",
    [body.id],
  );
  if (!current.rows[0])
    return NextResponse.json({ error: "Incident not found" }, { status: 404 });
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (
    residentIds &&
    current.rows[0].resident_id &&
    !residentIds.includes(current.rows[0].resident_id)
  ) {
    return NextResponse.json(
      { error: "Incident is not assigned to your staff account" },
      { status: 403 },
    );
  }
  await getPool().query("DELETE FROM incident_reports WHERE id = $1", [
    body.id,
  ]);
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, 'deleted', 'incident', $2, $3::jsonb)`,
    [
      session.id,
      body.id,
      JSON.stringify({ reference: current.rows[0].incident_reference }),
    ],
  );
  return NextResponse.json({ ok: true });
}
