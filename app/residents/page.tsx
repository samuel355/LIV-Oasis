import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import ResidentWorkspace from "./resident-workspace";

export default async function ResidentsPage({ searchParams }: { searchParams: { residentId?: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const permissions = await getUserPermissions(session.id);
  if (residentIds && residentIds.length === 0) {
    return <ResidentWorkspace initialResidents={[]} staff={[]} canManage={false} canManageCarePlans={false} canAssign={false} canViewInstitutions={["super_admin", "administrator"].includes(session.role)} initialSelectedResidentId={searchParams.residentId ?? ""} />;
  }
  const params = residentIds ? [residentIds.join(",")] : [];
  const accessClause = residentIds ? "AND r.id = ANY(string_to_array($1, ',')::uuid[])" : "";
  const [result, staff] = await Promise.all([
    getPool().query(
    `SELECT r.id, r.resident_number, r.full_name, r.date_of_birth, r.gender,
            r.admission_date, r.status, r.address, r.phone, r.emergency_contact,
            r.allergies, r.dietary_requirements, r.mobility_requirements,
            r.support_needs, r.additional_notes,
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
            ,COALESCE((SELECT json_agg(json_build_object(
                        'id', cp.id, 'title', cp.title, 'plan_type', cp.plan_type, 'status', cp.status,
                        'effective_from', cp.effective_from, 'review_date', cp.review_date,
                        'goals', cp.goals, 'support_strategies', cp.support_strategies,
                        'risk_considerations', cp.risk_considerations, 'updated_at', cp.updated_at)
                      ORDER BY CASE WHEN cp.status = 'active' THEN 0 ELSE 1 END, cp.review_date NULLS LAST, cp.updated_at DESC)
                      FROM resident_care_plans cp
                      WHERE cp.resident_id = r.id), '[]') AS care_plans
     FROM residents r
     LEFT JOIN facilities f ON f.id = r.facility_id
     LEFT JOIN institutions i ON i.id = f.institution_id
     WHERE r.status != 'discharged' ${accessClause}
     ORDER BY r.full_name ASC`,
    params
    ),
    getPool().query(
      `SELECT u.id, u.full_name
       FROM users u JOIN roles role ON role.id = u.role_id
       WHERE u.status = 'active' AND role.name = 'staff'
       ORDER BY u.full_name`
    )
  ]);

  const residents = result.rows.map((resident) => ({
    ...resident,
    date_of_birth: resident.date_of_birth instanceof Date ? resident.date_of_birth.toISOString() : resident.date_of_birth,
    admission_date: resident.admission_date instanceof Date ? resident.admission_date.toISOString() : resident.admission_date,
    audit_entries: (resident.audit_entries || []).map((entry: { created_at: string | Date }) => ({
      ...entry,
      created_at: entry.created_at instanceof Date ? entry.created_at.toISOString() : String(entry.created_at)
    })),
    notes_entries: (resident.notes_entries || []).map((entry: { logged_at: string | Date }) => ({
      ...entry,
      logged_at: entry.logged_at instanceof Date ? entry.logged_at.toISOString() : String(entry.logged_at)
    })),
    care_plans: (resident.care_plans || []).map((plan: { effective_from: string | Date; review_date: string | Date | null; updated_at: string | Date }) => ({
      ...plan,
      effective_from: plan.effective_from instanceof Date ? plan.effective_from.toISOString() : String(plan.effective_from),
      review_date: plan.review_date instanceof Date ? plan.review_date.toISOString() : plan.review_date,
      updated_at: plan.updated_at instanceof Date ? plan.updated_at.toISOString() : String(plan.updated_at)
    }))
  }));
  return <ResidentWorkspace initialResidents={residents} staff={staff.rows} canManage={["super_admin", "administrator", "supervisor", "staff"].includes(session.role)} canManageCarePlans={permissions.includes("care_plans.manage")} canAssign={permissions.includes("assignments.manage")} canViewInstitutions={["super_admin", "administrator"].includes(session.role)} initialSelectedResidentId={searchParams.residentId ?? ""} />;
}
