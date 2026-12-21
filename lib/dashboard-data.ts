import { getAuthorizedResidentIds } from "@/lib/access";
import { query } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";

export type DashboardData = {
  connected: true;
  metrics: {
    residents: number;
    awayResidents: number;
    activeStaff: number;
    staffOnDuty: number;
    careLogsToday: number;
    pendingDocumentation: number;
    medicationRecordsToday: number;
    openIncidents: number;
    upcomingAppointments: number;
    outstandingMaintenance: number;
  };
  completion: {
    day: string;
    label: string;
    completed: number;
    total: number;
  }[];
  activity: {
    type: string;
    title: string;
    detail: string;
    createdAt: string;
  }[];
  openWork: { type: string; title: string; href: string }[];
};

function scopeClause(residentIds: string[] | null, column = "resident_id") {
  return residentIds ? `${column} = ANY($1::uuid[])` : "TRUE";
}

export async function getDashboardData(
  session: SessionUser,
): Promise<DashboardData> {
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const params = residentIds ? [residentIds] : [];
  const residentScope = scopeClause(residentIds);
  const residentTableScope = scopeClause(residentIds, "id");

  const [
    residentCounts,
    staffCounts,
    careCounts,
    medicationCounts,
    incidentCounts,
    appointmentCounts,
    maintenanceCounts,
    completion,
    activity,
    openWork,
  ] = await Promise.all([
    query<{ residents: string; away: string }>(
      `SELECT count(*) FILTER (WHERE status != 'discharged')::text AS residents,
              count(*) FILTER (WHERE status = 'away')::text AS away
       FROM residents WHERE ${residentTableScope}`,
      params,
    ),
    query<{ active: string; on_duty: string }>(
      `SELECT
         (SELECT count(*) FROM users u JOIN roles r ON r.id = u.role_id
          WHERE u.status = 'active' AND r.name NOT IN ('read_only'))::text AS active,
         (SELECT count(DISTINCT staff_user_id) FROM daily_care_logs
          WHERE entry_date = current_date AND ${scopeClause(residentIds)})::text AS on_duty`,
      params,
    ),
    query<{ completed: string; pending: string }>(
      `SELECT count(*) FILTER (WHERE status = 'submitted')::text AS completed,
              count(*) FILTER (WHERE status = 'draft')::text AS pending
       FROM daily_care_logs
       WHERE entry_date = current_date AND ${residentScope}`,
      params,
    ),
    query<{ total: string }>(
      `SELECT count(*)::text AS total FROM medication_administration
       WHERE scheduled_time::date = current_date AND ${residentScope}`,
      params,
    ),
    query<{ total: string }>(
      `SELECT count(*)::text AS total FROM incident_reports
       WHERE status IN ('submitted', 'under_review', 'follow_up_required')
         AND ${residentScope}`,
      params,
    ),
    query<{ total: string }>(
      `SELECT count(*)::text AS total FROM appointments
       WHERE appointment_at >= now() AND status = 'scheduled' AND ${residentScope}`,
      params,
    ),
    query<{ total: string }>(
      `SELECT count(*)::text AS total FROM maintenance_requests
       WHERE status IN ('open', 'in_progress')`,
      [],
    ),
    query<{ day: string; completed: string; total: string }>(
      `SELECT dates.day::date::text AS day,
              count(l.id) FILTER (WHERE l.status = 'submitted')::text AS completed,
              count(l.id)::text AS total
       FROM generate_series(current_date - interval '6 days', current_date, interval '1 day') dates(day)
       LEFT JOIN daily_care_logs l
         ON l.entry_date = dates.day::date AND ${residentScope.replace("resident_id", "l.resident_id")}
       GROUP BY dates.day ORDER BY dates.day`,
      params,
    ),
    query<{ type: string; title: string; detail: string; created_at: string }>(
      `SELECT * FROM (
         SELECT 'Care log' AS type,
                r.full_name || ' documented by ' || u.full_name AS title,
                l.shift || ' shift' AS detail, l.created_at
         FROM daily_care_logs l
         JOIN residents r ON r.id = l.resident_id
         JOIN users u ON u.id = l.staff_user_id
         WHERE ${residentScope.replace("resident_id", "l.resident_id")}
         UNION ALL
         SELECT 'Incident', COALESCE(r.full_name, 'Resident incident') || ' incident report',
                i.status, i.created_at
         FROM incident_reports i
         LEFT JOIN residents r ON r.id = i.resident_id
         WHERE ${residentScope.replace("resident_id", "i.resident_id")}
         UNION ALL
         SELECT 'Medication', r.full_name || ' medication record',
                ma.status, ma.created_at
         FROM medication_administration ma
         JOIN residents r ON r.id = ma.resident_id
         WHERE ${residentScope.replace("resident_id", "ma.resident_id")}
       ) recent
       ORDER BY created_at DESC LIMIT 6`,
      params,
    ),
    query<{ type: string; title: string; href: string }>(
      `SELECT * FROM (
         SELECT 'Incident' AS type, 'Incident follow-up required' AS title, '/incidents' AS href, i.created_at
         FROM incident_reports i
         WHERE i.status IN ('under_review', 'follow_up_required') AND ${residentScope.replace("resident_id", "i.resident_id")}
         UNION ALL
         SELECT 'Handover', 'Open shift handover requires attention', '/staff-shifts', h.created_at
         FROM shift_handover_notes h WHERE h.status = 'open'
         UNION ALL
         SELECT 'Maintenance', 'Outstanding maintenance request', '/operations', m.reported_at
         FROM maintenance_requests m WHERE m.status IN ('open', 'in_progress')
       ) work ORDER BY created_at DESC LIMIT 6`,
      params,
    ),
  ]);

  return {
    connected: true,
    metrics: {
      residents: Number(residentCounts.rows[0]?.residents ?? 0),
      awayResidents: Number(residentCounts.rows[0]?.away ?? 0),
      activeStaff: Number(staffCounts.rows[0]?.active ?? 0),
      staffOnDuty: Number(staffCounts.rows[0]?.on_duty ?? 0),
      careLogsToday: Number(careCounts.rows[0]?.completed ?? 0),
      pendingDocumentation: Number(careCounts.rows[0]?.pending ?? 0),
      medicationRecordsToday: Number(medicationCounts.rows[0]?.total ?? 0),
      openIncidents: Number(incidentCounts.rows[0]?.total ?? 0),
      upcomingAppointments: Number(appointmentCounts.rows[0]?.total ?? 0),
      outstandingMaintenance: Number(maintenanceCounts.rows[0]?.total ?? 0),
    },
    completion: completion.rows.map((row) => ({
      day: row.day,
      label: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
        new Date(`${row.day}T12:00:00`),
      ),
      completed: Number(row.completed),
      total: Number(row.total),
    })),
    activity: activity.rows.map((row) => ({
      type: row.type,
      title: row.title,
      detail: row.detail,
      createdAt: row.created_at,
    })),
    openWork: openWork.rows.map(({ type, title, href }) => ({
      type,
      title,
      href,
    })),
  };
}
