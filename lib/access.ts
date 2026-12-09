import { getPool } from "@/lib/db";

export async function getAuthorizedResidentIds(userId: string, role: string) {
  if (role === "super_admin" || role === "administrator") return null;

  if (role === "staff" || role === "caregiver") {
    const result = await getPool().query<{ id: string }>(
      `SELECT DISTINCT r.id
       FROM residents r
       JOIN resident_staff_assignments a ON a.resident_id = r.id
       WHERE a.staff_user_id = $1
         AND a.status = 'active'
         AND r.status != 'discharged'`,
      [userId]
    );
    return result.rows.map((row) => row.id);
  }

  if (role === "institution_admin") {
    const result = await getPool().query<{ id: string }>(
      `SELECT DISTINCT r.id
       FROM residents r
       JOIN facilities f ON f.id = r.facility_id
       JOIN institution_users iu ON iu.institution_id = f.institution_id
       WHERE iu.user_id = $1
         AND iu.status = 'active'
         AND r.status != 'discharged'`,
      [userId]
    );
    return result.rows.map((row) => row.id);
  }

  const result = await getPool().query<{ id: string }>(
    "SELECT id FROM residents WHERE status != 'discharged'"
  );
  return result.rows.map((row) => row.id);
}
