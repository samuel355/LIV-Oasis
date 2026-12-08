import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import MedicationWorkspace from "./medication-workspace";

export default async function MedicationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds ? "AND r.id = ANY(string_to_array($1, ',')::uuid[])" : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const [residents, medications] = await Promise.all([
    getPool().query(`SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`, params),
    getPool().query(
      `SELECT m.id, m.medication_name, m.prescribed_dose, m.route, m.frequency, m.scheduled_times,
              r.full_name AS resident_name
       FROM medications m JOIN residents r ON r.id = m.resident_id
       WHERE m.status = 'active' ${accessClause} ORDER BY r.full_name, m.medication_name`,
      params
    )
  ]);
  return <MedicationWorkspace residents={residents.rows} initialMedications={medications.rows} />;
}
