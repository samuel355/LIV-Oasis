import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import MedicationWorkspace from "./medication-workspace";

export default async function MedicationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const permissions = await getUserPermissions(session.id);
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds
    ? "AND r.id = ANY(string_to_array($1, ',')::uuid[])"
    : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);
  const [residents, medications, administrations] = await Promise.all([
    getPool().query(
      `SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`,
      params,
    ),
    getPool().query(
      `SELECT m.id, m.resident_id, m.medication_name, m.prescribed_dose, m.route, m.frequency, m.scheduled_times,
              m.start_date, m.end_date, r.full_name AS resident_name
       FROM medications m JOIN residents r ON r.id = m.resident_id
       WHERE m.status = 'active' ${accessClause} ORDER BY r.full_name, m.medication_name`,
      params,
    ),
    getPool().query(
      `SELECT a.id, a.medication_id, a.resident_id, a.scheduled_time, a.status,
              m.medication_name, m.prescribed_dose, m.route, r.full_name AS resident_name
       FROM medication_administration a
       JOIN medications m ON m.id = a.medication_id
       JOIN residents r ON r.id = a.resident_id
       WHERE a.scheduled_time >= $${params.length + 1}::timestamptz
         AND a.scheduled_time < $${params.length + 2}::timestamptz
         ${residentIds ? `AND a.resident_id = ANY(string_to_array($1, ',')::uuid[])` : ""}
       ORDER BY a.scheduled_time`,
      residentIds
        ? [
            residentIds.join(","),
            monthStart.toISOString(),
            monthEnd.toISOString(),
          ]
        : [monthStart.toISOString(), monthEnd.toISOString()],
    ),
  ]);
  return (
    <MedicationWorkspace
      initialDate={new Date().toISOString()}
      userFullName={session.fullName}
      residents={residents.rows}
      initialMedications={medications.rows}
      initialAdministrations={administrations.rows}
      canManage={permissions.includes("medications.manage")}
      canAdminister={
        permissions.includes("medications.administer") ||
        permissions.includes("medications.manage")
      }
    />
  );
}
