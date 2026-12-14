import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("assignments.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const result = await getPool().query(
    `SELECT a.id, a.start_date, a.status, r.full_name AS resident_name,
            r.resident_number, u.full_name AS staff_name, u.email AS staff_email
     FROM resident_staff_assignments a
     JOIN residents r ON r.id = a.resident_id
     JOIN users u ON u.id = a.staff_user_id
     WHERE a.status = 'active'
     ORDER BY r.full_name, u.full_name`,
  );
  return NextResponse.json({ assignments: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("assignments.manage"))
    return NextResponse.json(
      { error: "Supervisor access required" },
      { status: 403 },
    );
  const body = (await request.json()) as {
    residentId?: string;
    staffUserId?: string;
    startDate?: string;
  };
  if (!body.residentId || !body.staffUserId)
    return NextResponse.json(
      { error: "Resident and staff member are required" },
      { status: 400 },
    );
  try {
    const eligible = await getPool().query(
      `SELECT 1
       FROM residents r
       JOIN users u ON u.id = $2
       JOIN roles role ON role.id = u.role_id
       WHERE r.id = $1
         AND r.status != 'discharged'
         AND role.name = 'staff'`,
      [body.residentId, body.staffUserId],
    );
    if (!eligible.rowCount) {
      return NextResponse.json(
        { error: "Resident or Staff member is not eligible for assignment" },
        { status: 400 },
      );
    }
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO resident_staff_assignments (resident_id, staff_user_id, assigned_by, start_date)
       VALUES ($1, $2, $3, COALESCE(NULLIF($4, '')::date, current_date))
       ON CONFLICT (resident_id, staff_user_id) WHERE status = 'active'
       DO UPDATE SET start_date = EXCLUDED.start_date
       RETURNING id`,
      [body.residentId, body.staffUserId, session.id, body.startDate ?? ""],
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id)
       VALUES ($1, 'assigned', 'resident_staff_assignment', $2)`,
      [session.id, result.rows[0].id],
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  } catch (error) {
    console.error("Assignment failed", error);
    return NextResponse.json(
      { error: "Unable to assign resident" },
      { status: 500 },
    );
  }
}
