import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import BehaviourWorkspace from "./behaviour-workspace";

export default async function BehaviourPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds ? "WHERE b.resident_id = ANY(string_to_array($1, ',')::uuid[])" : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const [residents, records] = await Promise.all([
    getPool().query(`SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`, params),
    getPool().query(
      `SELECT b.id, b.observed_at, b.behaviour, b.intervention_used,
              b.resident_response, b.outcome, r.full_name AS resident_name
       FROM behaviour_records b JOIN residents r ON r.id = b.resident_id
       ${accessClause} ORDER BY b.observed_at DESC`,
      params
    )
  ]);
  const normalizedRecords = records.rows.map((record) => ({
    ...record,
    observed_at: record.observed_at instanceof Date ? record.observed_at.toISOString() : String(record.observed_at)
  }));
  return <BehaviourWorkspace residents={residents.rows} initialRecords={normalizedRecords} />;
}
