import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getUserPermissions } from "@/lib/auth";
import { formatDateTime } from "@/lib/date-format";
import ResidentNotesFeed from "./resident-notes-feed";

type ResidentSummary = {
  id: string;
  resident_number: string;
  full_name: string;
  status: string;
  date_of_birth: string | Date | null;
  admission_date: string | Date | null;
  phone: string | null;
  address: string | null;
  emergency_contact: string | null;
  allergies: string | null;
  support_needs: string | null;
};

export default async function ResidentNotesPage({
  searchParams,
}: {
  searchParams: {
    createdNoteId?: string;
    noteId?: string;
    editNoteId?: string;
    exportNoteId?: string;
    exportResidentId?: string;
  };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const permissions = await getUserPermissions(session.id);
  if (residentIds && residentIds.length === 0)
    return (
      <ResidentNotesFeed
        notes={[]}
        createdNoteId={searchParams.createdNoteId}
        initialNoteId={searchParams.noteId}
        initialEditingNoteId={searchParams.editNoteId}
        initialExportNoteId={searchParams.exportNoteId}
        initialExportResidentId={searchParams.exportResidentId}
        canManageNotes={permissions.includes("care_logs.manage")}
      />
    );
  const [notes, residents] = await Promise.all([
    getPool().query(
      `SELECT d.id, d.entry_date + d.entry_time AS logged_at, d.entry_date, d.entry_time,
            d.shift, d.status, d.general_presentation, d.mood, d.physical_wellbeing,
            d.personal_hygiene, d.meals_nutrition, d.fluid_intake, d.activities,
            d.community_outings, d.social_interactions, d.sleep_observations,
            d.health_observations, d.behavioural_observations,
            d.support_provided, d.support_outcome, d.additional_notes,
            d.created_at, d.updated_at, staff.id AS staff_id, d.resident_id,
            staff.full_name AS staff_name, r.full_name AS resident_name,
            COALESCE((
              SELECT json_agg(json_build_object(
                'id', doc.id,
                'file_name', doc.file_name,
                'mime_type', doc.mime_type,
                'size_bytes', doc.size_bytes,
                'category', doc.category,
                'expires_on', doc.expires_on,
                'uploaded_at', doc.uploaded_at
              ) ORDER BY doc.uploaded_at DESC NULLS LAST, doc.created_at DESC)
              FROM documents doc
              WHERE doc.entity_type = 'resident_note'
                AND doc.entity_id = d.id
                AND doc.status = 'uploaded'
            ), '[]') AS attachments,
            concat_ws(E'\n\n',
              NULLIF('Observations: ' || regexp_replace(regexp_replace(d.additional_notes, '</(div|p)>', E'\n', 'gi'), '<[^>]*>', '', 'g'), 'Observations: '),
              NULLIF('General presentation: ' || d.general_presentation, 'General presentation: '),
              NULLIF('Mood: ' || d.mood, 'Mood: '),
              NULLIF('Physical wellbeing: ' || d.physical_wellbeing, 'Physical wellbeing: '),
              NULLIF('Activities: ' || d.activities, 'Activities: '),
              NULLIF('Community outings: ' || d.community_outings, 'Community outings: '),
              NULLIF('Social interactions: ' || d.social_interactions, 'Social interactions: '),
              NULLIF('Sleep observations: ' || d.sleep_observations, 'Sleep observations: '),
              NULLIF('Health observations: ' || d.health_observations, 'Health observations: '),
              NULLIF('Behavioural observations: ' || d.behavioural_observations, 'Behavioural observations: '),
              NULLIF('Support provided: ' || d.support_provided, 'Support provided: '),
              NULLIF('Outcome: ' || d.support_outcome, 'Outcome: ')
            ) AS note
     FROM daily_care_logs d
     JOIN residents r ON r.id = d.resident_id
     JOIN users staff ON staff.id = d.staff_user_id
     WHERE r.status != 'discharged'
       ${residentIds ? "AND d.resident_id = ANY(string_to_array($1, ',')::uuid[])" : ""}
       AND concat_ws('', d.general_presentation, d.mood, d.physical_wellbeing,
         d.activities, d.community_outings, d.social_interactions, d.sleep_observations,
         d.health_observations, d.behavioural_observations, d.support_provided,
         d.support_outcome, d.additional_notes) <> ''
     ORDER BY d.entry_date DESC, d.entry_time DESC
     LIMIT 100`,
      residentIds ? [residentIds.join(",")] : [],
    ),
    getPool().query<ResidentSummary>(
      `SELECT id, resident_number, full_name, status, date_of_birth, admission_date,
               phone, address, emergency_contact, allergies, support_needs
        FROM residents
        WHERE status != 'discharged'
          ${residentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""}
        ORDER BY full_name`,
      residentIds ? [residentIds.join(",")] : [],
    ),
  ]);
  return (
    <ResidentNotesFeed
      residents={residents.rows.map((resident) => ({
        ...resident,
        date_of_birth:
          resident.date_of_birth instanceof Date
            ? resident.date_of_birth.toISOString()
            : resident.date_of_birth,
        admission_date:
          resident.admission_date instanceof Date
            ? resident.admission_date.toISOString()
            : resident.admission_date,
      }))}
      notes={notes.rows.map((note) => ({
        ...note,
        entry_date: String(note.entry_date).slice(0, 10),
        entry_time: String(note.entry_time).slice(0, 8),
        created_at: formatDateTime(
          note.created_at instanceof Date
            ? note.created_at
            : String(note.created_at),
        ),
        updated_at: formatDateTime(
          note.updated_at instanceof Date
            ? note.updated_at
            : String(note.updated_at),
        ),
        time_label: formatDateTime(
          note.logged_at instanceof Date
            ? note.logged_at
            : String(note.logged_at),
        ),
      }))}
      createdNoteId={searchParams.createdNoteId}
      initialNoteId={searchParams.noteId}
      initialEditingNoteId={searchParams.editNoteId}
      initialExportNoteId={searchParams.exportNoteId}
      initialExportResidentId={searchParams.exportResidentId}
      canManageNotes={permissions.includes("care_logs.manage")}
    />
  );
}
