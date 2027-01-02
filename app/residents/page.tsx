import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import ResidentWorkspace from "./resident-workspace";
import type {
  Administration,
  Medication,
} from "@/app/medications/medication-workspace";

export default async function ResidentsPage({
  searchParams,
}: {
  searchParams: { residentId?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const permissions = await getUserPermissions(session.id);
  if (residentIds && residentIds.length === 0) {
    return (
      <ResidentWorkspace
        initialResidents={[]}
        staff={[]}
        canManage={false}
        canDelete={false}
        canAssign={false}
        canManageMedications={false}
        canManageNotes={false}
        initialMedications={[]}
        initialAdministrations={[]}
        canPrintNotes={[
          "super_admin",
          "administrator",
          "institution_admin",
        ].includes(session.role)}
        initialSelectedResidentId={searchParams.residentId ?? ""}
      />
    );
  }
  const params = residentIds ? [residentIds.join(",")] : [];
  const accessClause = residentIds
    ? "AND r.id = ANY(string_to_array($1, ',')::uuid[])"
    : "";
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);
  const [result, staff, medications, administrations] = await Promise.all([
    getPool().query(
      `SELECT r.id, r.resident_number, r.full_name, r.date_of_birth, r.gender,
            r.admission_date, r.status, r.address, r.phone, r.emergency_contact,
            r.allergies, r.dietary_requirements, r.mobility_requirements,
            r.communication_preferences, r.support_needs, r.additional_notes,
            r.photograph_url, r.pronouns, r.car_seat_type, r.medications_summary,
            r.pharmacy_name, r.pharmacy_contact, r.meal_plan, r.sleeping_habits,
            r.toileting_support, r.school_name, r.school_grade,
            f.id AS facility_id, f.name AS facility_name,
            i.id AS institution_id, i.name AS institution_name,
            COALESCE((SELECT json_agg(json_build_object('id', u.id, 'name', u.full_name) ORDER BY u.full_name)
                      FROM resident_staff_assignments a JOIN users u ON u.id = a.staff_user_id
                      WHERE a.resident_id = r.id AND a.status = 'active'), '[]') AS assigned_staff,
            COALESCE((SELECT json_agg(json_build_object(
                        'id', al.id, 'action', al.action, 'actor', COALESCE(actor.full_name, 'System'),
                        'metadata', al.metadata, 'created_at', al.created_at)
                      ORDER BY al.created_at DESC)
                      FROM audit_logs al LEFT JOIN users actor ON actor.id = al.actor_user_id
                      WHERE al.entity_type = 'resident' AND al.entity_id = r.id), '[]') AS audit_entries
            ,COALESCE((SELECT json_agg(json_build_object(
                        'id', d.id, 'logged_at', d.entry_date + d.entry_time, 'shift', d.shift,
                        'status', d.status, 'staff', staff.full_name,
                        'note', concat_ws(E'\n\n',
                          NULLIF('General presentation: ' || d.general_presentation, 'General presentation: '),
                          NULLIF('Mood: ' || d.mood, 'Mood: '),
                          NULLIF('Physical wellbeing: ' || d.physical_wellbeing, 'Physical wellbeing: '),
                          NULLIF('Activities: ' || d.activities, 'Activities: '),
                          NULLIF('Support provided: ' || d.support_provided, 'Support provided: '),
                          NULLIF('Outcome: ' || d.support_outcome, 'Outcome: '),
                          NULLIF('Additional notes: ' || d.additional_notes, 'Additional notes: ')
                        ))
                      ORDER BY d.entry_date DESC, d.entry_time DESC)
                      FROM daily_care_logs d JOIN users staff ON staff.id = d.staff_user_id
                      WHERE d.resident_id = r.id
                        AND concat_ws('', d.general_presentation, d.mood, d.physical_wellbeing,
                          d.activities, d.support_provided, d.support_outcome, d.additional_notes) <> ''), '[]') AS notes_entries
     FROM residents r
     LEFT JOIN facilities f ON f.id = r.facility_id
     LEFT JOIN institutions i ON i.id = f.institution_id
     WHERE r.status != 'discharged' ${accessClause}
     ORDER BY r.full_name ASC`,
      params,
    ),
    getPool().query(
      `SELECT u.id, u.full_name
       FROM users u JOIN roles role ON role.id = u.role_id
       WHERE u.status = 'active' AND role.name = 'staff'
       ORDER BY u.full_name`,
    ),
    getPool().query<Medication>(
      `SELECT m.id, m.resident_id, m.medication_name, m.prescribed_dose, m.route,
              m.frequency, m.scheduled_times, m.start_date, m.end_date,
              r.full_name AS resident_name
       FROM medications m
       JOIN residents r ON r.id = m.resident_id
       WHERE m.status = 'active' ${accessClause}
       ORDER BY m.medication_name`,
      params,
    ),
    getPool().query<Administration>(
      `SELECT a.id, a.medication_id, a.resident_id, a.scheduled_time, a.status,
              m.medication_name, m.prescribed_dose, m.route,
              r.full_name AS resident_name, a.admin_initials,
              u.full_name AS staff_name, a.created_at
       FROM medication_administration a
       JOIN medications m ON m.id = a.medication_id
       JOIN residents r ON r.id = a.resident_id
       LEFT JOIN users u ON u.id = a.staff_user_id
       WHERE a.scheduled_time >= $${params.length + 1}::timestamptz
         AND a.scheduled_time < $${params.length + 2}::timestamptz
         ${residentIds ? `AND a.resident_id = ANY(string_to_array($1, ',')::uuid[])` : ""}
       ORDER BY a.scheduled_time`,
      residentIds
        ? [
            ...params,
            monthStart.toISOString(),
            monthEnd.toISOString(),
          ]
        : [monthStart.toISOString(), monthEnd.toISOString()],
    ),
  ]);

  const residents = result.rows.map((resident) => ({
    ...resident,
    date_of_birth:
      resident.date_of_birth instanceof Date
        ? resident.date_of_birth.toISOString()
        : resident.date_of_birth,
    admission_date:
      resident.admission_date instanceof Date
        ? resident.admission_date.toISOString()
        : resident.admission_date,
    audit_entries: (resident.audit_entries || []).map(
      (entry: { created_at: string | Date }) => ({
        ...entry,
        created_at:
          entry.created_at instanceof Date
            ? entry.created_at.toISOString()
            : String(entry.created_at),
      }),
    ),
    notes_entries: (resident.notes_entries || []).map(
      (entry: { logged_at: string | Date }) => ({
        ...entry,
        logged_at:
          entry.logged_at instanceof Date
            ? entry.logged_at.toISOString()
            : String(entry.logged_at),
      }),
    ),
  }));
  return (
    <ResidentWorkspace
      initialResidents={residents}
      staff={staff.rows}
      initialMedications={medications.rows}
      initialAdministrations={administrations.rows}
      canManage={[
        "super_admin",
        "administrator",
        "supervisor",
        "staff",
        "caregiver",
        "institution_admin",
      ].includes(session.role)}
      canDelete={[
        "super_admin",
        "administrator",
        "institution_admin",
      ].includes(session.role)}
      canAssign={permissions.includes("assignments.manage")}
      canManageMedications={permissions.includes("medications.manage")}
      canManageNotes={permissions.includes("care_logs.manage")}
      canPrintNotes={[
        "super_admin",
        "administrator",
        "institution_admin",
      ].includes(session.role)}
      initialSelectedResidentId={searchParams.residentId ?? ""}
    />
  );
}
