import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import BehaviourWorkspace from "./behaviour-workspace";

export default async function BehaviourPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds
    ? "WHERE b.resident_id = ANY(string_to_array($1, ',')::uuid[])"
    : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const [residents, records, staff] = await Promise.all([
    getPool().query(
      `SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`,
      params,
    ),
    getPool().query(
      `SELECT b.*, r.full_name AS resident_name, u.full_name AS staff_name
      FROM behaviour_records b JOIN residents r ON r.id = b.resident_id JOIN users u ON u.id = b.recorded_by
       ${accessClause} ORDER BY b.observed_at DESC`,
      params,
    ),
    session.role === "super_admin"
      ? getPool().query(
          `SELECT u.id, u.full_name FROM users u JOIN roles role ON role.id = u.role_id WHERE u.status = 'active' AND role.name = 'staff' ORDER BY u.full_name`,
        )
      : Promise.resolve({ rows: [] }),
  ]);
  const normalizedRecords = records.rows.map((record) => ({
    ...record,
    observed_at:
      record.observed_at instanceof Date
        ? record.observed_at.toISOString()
        : String(record.observed_at),
    started_at:
      record.started_at instanceof Date
        ? record.started_at.toISOString()
        : record.started_at,
    ended_at:
      record.ended_at instanceof Date
        ? record.ended_at.toISOString()
        : record.ended_at,
  }));
  return (
    <BehaviourWorkspace
      residents={residents.rows}
      staff={staff.rows}
      currentStaffName={session.fullName}
      canSelectStaff={session.role === "super_admin"}
      initialRecords={normalizedRecords}
      canManage={(await getUserPermissions(session.id)).includes(
        "behaviour.manage",
      )}
    />
  );
}
