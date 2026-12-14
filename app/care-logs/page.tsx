import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import CareLogWorkspace from "./care-log-workspace";

export default async function CareLogsPage({
  searchParams,
}: {
  searchParams: { residentId?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const residents = await getPool().query(
    `SELECT id, resident_number, full_name
     FROM residents
     WHERE status != 'discharged'
       ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""}
     ORDER BY full_name`,
    residentIds ? [residentIds.join(",")] : [],
  );
  return (
    <CareLogWorkspace
      residents={residents.rows}
      initialResidentId={searchParams.residentId ?? ""}
    />
  );
}
