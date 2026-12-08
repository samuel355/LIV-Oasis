import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { formatDateTime } from "@/lib/date-format";
import ResidentNotesFeed from "./resident-notes-feed";

export default async function ResidentNotesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && residentIds.length === 0) return <ResidentNotesFeed notes={[]} />;
  const notes = await getPool().query(
    `SELECT d.id, d.entry_date + d.entry_time AS logged_at, d.shift, d.status,
            staff.id AS staff_id, d.resident_id,
            staff.full_name AS staff_name, r.full_name AS resident_name,
            concat_ws(E'\n\n',
              NULLIF('General presentation: ' || d.general_presentation, 'General presentation: '),
              NULLIF('Mood: ' || d.mood, 'Mood: '),
              NULLIF('Physical wellbeing: ' || d.physical_wellbeing, 'Physical wellbeing: '),
              NULLIF('Activities: ' || d.activities, 'Activities: '),
              NULLIF('Support provided: ' || d.support_provided, 'Support provided: '),
              NULLIF('Outcome: ' || d.support_outcome, 'Outcome: '),
              NULLIF('Additional notes: ' || d.additional_notes, 'Additional notes: ')
            ) AS note
     FROM daily_care_logs d
     JOIN residents r ON r.id = d.resident_id
     JOIN users staff ON staff.id = d.staff_user_id
     WHERE r.status != 'discharged'
       ${residentIds ? "AND d.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
       AND concat_ws('', d.general_presentation, d.mood, d.physical_wellbeing,
         d.activities, d.support_provided, d.support_outcome, d.additional_notes) <> ''
     ORDER BY d.entry_date DESC, d.entry_time DESC
     LIMIT 100`,
    residentIds ? [residentIds.join(",")] : []
  );
  return <ResidentNotesFeed notes={notes.rows.map((note) => ({
    ...note,
    time_label: formatDateTime(note.logged_at instanceof Date ? note.logged_at : String(note.logged_at))
  }))} />;
}
