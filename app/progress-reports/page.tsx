import { redirect } from "next/navigation";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import ProgressReportsWorkspace from "./progress-reports-workspace";

export default async function ProgressReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const ids = await getAuthorizedResidentIds(session.id, session.role);
  const params = ids ? [ids.join(",")] : [];
  const [residents, reports] = await Promise.all([
    getPool().query(
      `SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${ids ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`,
      params,
    ),
    getPool().query(
      `SELECT p.*, r.full_name AS resident_name, r.resident_number, u.full_name AS author_name FROM progress_reports p JOIN residents r ON r.id = p.resident_id JOIN users u ON u.id = p.updated_by ${ids ? "WHERE p.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY p.reporting_month DESC, p.updated_at DESC`,
      params,
    ),
  ]);
  const normalized = reports.rows.map((report) => ({
    ...report,
    reporting_month:
      report.reporting_month instanceof Date
        ? report.reporting_month.toISOString()
        : String(report.reporting_month),
    next_review_date:
      report.next_review_date instanceof Date
        ? report.next_review_date.toISOString()
        : report.next_review_date,
  }));
  return (
    <ProgressReportsWorkspace
      residents={residents.rows}
      initialReports={normalized}
      canManage={(await getUserPermissions(session.id)).includes(
        "progress_reports.manage",
      )}
    />
  );
}
