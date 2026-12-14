import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import AppointmentWorkspace from "./appointment-workspace";

export default async function AppointmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const accessClause = residentIds
    ? "WHERE a.resident_id = ANY(string_to_array($1, ',')::uuid[])"
    : "";
  const params = residentIds ? [residentIds.join(",")] : [];
  const [residents, appointments] = await Promise.all([
    getPool().query(
      `SELECT id, resident_number, full_name FROM residents WHERE status != 'discharged' ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""} ORDER BY full_name`,
      params,
    ),
    getPool().query(
      `SELECT a.id, a.appointment_type, a.appointment_at, a.provider_name, a.location,
              a.follow_up_required, a.status, r.full_name AS resident_name
       FROM appointments a JOIN residents r ON r.id = a.resident_id
       ${accessClause} ORDER BY a.appointment_at`,
      params,
    ),
  ]);
  const normalizedAppointments = appointments.rows.map((appointment) => ({
    ...appointment,
    appointment_at:
      appointment.appointment_at instanceof Date
        ? appointment.appointment_at.toISOString()
        : String(appointment.appointment_at),
  }));
  return (
    <AppointmentWorkspace
      residents={residents.rows}
      initialAppointments={normalizedAppointments}
    />
  );
}
