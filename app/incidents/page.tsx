import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import IncidentWorkspace from "./incident-workspace";

export default async function IncidentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds
    ? "WHERE i.resident_id = ANY(string_to_array($1, ',')::uuid[])"
    : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const [residents, incidents] = await Promise.all([
    getPool().query(
      `SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`,
      params,
    ),
    getPool().query(
      `SELECT i.id, i.incident_reference, i.resident_id, i.occurred_at, i.category, i.location, i.status,
              i.description, i.immediate_actions, i.medical_intervention, i.people_notified,
              i.follow_up_actions, i.incident_types, i.other_incident_type, i.contacted_parties,
              i.worker_name, i.worker_signature, i.worker_signature_date,
              i.supervisor_name, i.supervisor_signature, i.supervisor_signature_date,
              i.recommendations, i.policy_recommendations, i.agency_program,
              i.position_title, i.witnesses,
              i.created_at, i.updated_at, r.full_name AS resident_name,
              creator.full_name AS reporter_name,
              COALESCE((SELECT json_agg(json_build_object(
                'action', al.action, 'actor', actor.full_name, 'created_at', al.created_at
              ) ORDER BY al.created_at DESC)
              FROM audit_logs al LEFT JOIN users actor ON actor.id = al.actor_user_id
              WHERE al.entity_type = 'incident' AND al.entity_id = i.id), '[]'::json) AS audit_entries
       FROM incident_reports i LEFT JOIN residents r ON r.id = i.resident_id
       JOIN users creator ON creator.id = i.reporting_user_id
       ${accessClause} ORDER BY i.occurred_at DESC`,
      params,
    ),
  ]);
  const initialIncidents = incidents.rows.map((incident) => ({
    ...incident,
    occurred_at:
      incident.occurred_at instanceof Date
        ? incident.occurred_at.toISOString()
        : String(incident.occurred_at),
    created_at:
      incident.created_at instanceof Date
        ? incident.created_at.toISOString()
        : String(incident.created_at),
    updated_at:
      incident.updated_at instanceof Date
        ? incident.updated_at.toISOString()
        : String(incident.updated_at),
    audit_entries: (incident.audit_entries || []).map(
      (entry: { created_at: string | Date }) => ({
        ...entry,
        created_at:
          entry.created_at instanceof Date
            ? entry.created_at.toISOString()
            : String(entry.created_at),
      }),
    ),
  }));
  const permissions = await getUserPermissions(session.id);
  return (
    <IncidentWorkspace
      residents={residents.rows}
      initialIncidents={initialIncidents}
      canManage={permissions.includes("incidents.manage")}
      canExport={permissions.includes("reports.export")}
    />
  );
}
