import { redirect } from "next/navigation";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import StaffShiftWorkspace from "./staff-shift-workspace";

export default async function StaffShiftsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const [residents, staff, assignments, handovers] = await Promise.all([
    getPool().query(
      "SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ORDER BY full_name",
    ),
    getPool().query(
      `SELECT u.id, u.full_name, u.email
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.status = 'active' AND r.name = 'staff'
       ORDER BY u.full_name`,
    ),
    getPool().query(
      `SELECT a.id, a.start_date, r.full_name AS resident_name, r.resident_number, u.full_name AS staff_name
       FROM resident_staff_assignments a JOIN residents r ON r.id = a.resident_id
       JOIN users u ON u.id = a.staff_user_id WHERE a.status = 'active'
       ORDER BY r.full_name`,
    ),
    getPool().query(
      `SELECT h.id, h.shift_date, h.shift_type, h.residents_attention, h.health_concerns,
              h.medication_concerns, h.outstanding_tasks, h.status,
              out_user.full_name AS outgoing_staff, in_user.full_name AS incoming_staff
       FROM shift_handover_notes h JOIN users out_user ON out_user.id = h.outgoing_staff_id
       LEFT JOIN users in_user ON in_user.id = h.incoming_staff_id
       ORDER BY h.shift_date DESC, h.created_at DESC`,
    ),
  ]);
  const permissions = await getUserPermissions(session.id);
  const normalizedAssignments = assignments.rows.map((assignment) => ({
    ...assignment,
    start_date:
      assignment.start_date instanceof Date
        ? assignment.start_date.toISOString()
        : String(assignment.start_date),
  }));
  const normalizedHandovers = handovers.rows.map((handover) => ({
    ...handover,
    shift_date:
      handover.shift_date instanceof Date
        ? handover.shift_date.toISOString()
        : String(handover.shift_date),
  }));
  return (
    <StaffShiftWorkspace
      residents={residents.rows}
      staff={staff.rows}
      assignments={normalizedAssignments}
      handovers={normalizedHandovers}
      canAssign={permissions.includes("assignments.manage")}
      canManageHandovers={permissions.includes("handovers.manage")}
      canExport={permissions.includes("reports.export")}
    />
  );
}
