import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getPool } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/date-format";

const execFileAsync = promisify(execFile);

type ExportNote = {
  id: string;
  entry_date: string;
  entry_time: string;
  shift: string;
  general_presentation: string | null;
  mood: string | null;
  physical_wellbeing: string | null;
  personal_hygiene: string | null;
  meals_nutrition: string | null;
  fluid_intake: string | null;
  activities: string | null;
  community_outings: string | null;
  social_interactions: string | null;
  sleep_observations: string | null;
  health_observations: string | null;
  behavioural_observations: string | null;
  support_provided: string | null;
  support_outcome: string | null;
  additional_notes: string | null;
  staff_name: string;
  resident_id: string;
  resident_name: string;
  resident_number: string;
};

function toPayload(note: ExportNote, loggedInUser: string) {
  const observations = [
    ["Observations", note.additional_notes],
    ["General presentation", note.general_presentation],
    ["Mood", note.mood],
    ["Physical wellbeing", note.physical_wellbeing],
    ["Personal hygiene", note.personal_hygiene],
    ["Meals and nutrition", note.meals_nutrition],
    ["Fluid intake", note.fluid_intake],
    ["Activities", note.activities],
    ["Community outings", note.community_outings],
    ["Social interactions", note.social_interactions],
    ["Sleep observations", note.sleep_observations],
    ["Health observations", note.health_observations],
    ["Behavioural observations", note.behavioural_observations],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n\n");

  return {
    resident: note.resident_name,
    residentNumber: note.resident_number,
    shift: note.shift,
    date: formatDate(`${note.entry_date}T${note.entry_time}`),
    staff: note.staff_name,
    loggedInUser,
    observations,
    actions: note.support_provided,
    notes: note.support_outcome,
    submittedAt: formatDateTime(new Date()),
  };
}

export async function GET(
  request: Request,
  context: { params: { id: string } },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("reports.export")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const format = params.get("format") === "docx" ? "docx" : "pdf";
  const residentId = params.get("residentId");
  const from = params.get("from");
  const to = params.get("to");
  const noteIds = params.get("noteIds")?.split(",").filter(Boolean);
  const requestedId = context.params.id !== "all" ? context.params.id : null;
  if (!requestedId && !residentId) {
    return NextResponse.json(
      { error: "A resident is required for note exports" },
      { status: 400 },
    );
  }
  const authorizedResidentIds = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  if (authorizedResidentIds && authorizedResidentIds.length === 0) {
    return NextResponse.json(
      { error: "No residents are authorized for export" },
      { status: 403 },
    );
  }

  const values: unknown[] = [];
  const clauses = ["r.status != 'discharged'"];
  const add = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (requestedId) clauses.push(`d.id = ${add(requestedId)}`);
  if (noteIds?.length) clauses.push(`d.id = ANY(${add(noteIds)}::uuid[])`);
  if (residentId) clauses.push(`d.resident_id = ${add(residentId)}`);
  if (from) clauses.push(`d.entry_date >= ${add(from)}::date`);
  if (to) clauses.push(`d.entry_date <= ${add(to)}::date`);
  if (authorizedResidentIds)
    clauses.push(`d.resident_id = ANY(${add(authorizedResidentIds)}::uuid[])`);

  const result = await getPool().query<ExportNote>(
    `SELECT d.id, to_char(d.entry_date, 'YYYY-MM-DD') AS entry_date, to_char(d.entry_time, 'HH24:MI:SS') AS entry_time,
            d.shift, d.general_presentation, d.mood, d.physical_wellbeing, d.personal_hygiene,
            d.meals_nutrition, d.fluid_intake, d.activities, d.community_outings,
            d.social_interactions, d.sleep_observations, d.health_observations,
            d.behavioural_observations, d.support_provided, d.support_outcome, d.additional_notes,
            staff.full_name AS staff_name, r.id AS resident_id, r.full_name AS resident_name,
            r.resident_number
     FROM daily_care_logs d
     JOIN residents r ON r.id = d.resident_id
     JOIN users staff ON staff.id = d.staff_user_id
     WHERE ${clauses.join(" AND ")}
     ORDER BY d.entry_date ASC, d.entry_time ASC`,
    values,
  );
  if (!result.rows.length)
    return NextResponse.json(
      { error: "No resident notes found for the selected criteria" },
      { status: 404 },
    );

  const work = await mkdtemp(path.join(tmpdir(), "liv-resident-notes-"));
  const docxOutput = path.join(work, "liv-oasis-resident-notes.docx");
  const pdfOutput = path.join(work, "liv-oasis-resident-notes.pdf");
  const payloadPath = path.join(work, "payload.json");
  try {
    await writeFile(
      payloadPath,
      JSON.stringify({
        notes: result.rows.map((note) => toPayload(note, session.fullName)),
      }),
    );
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-resident-notes.py"),
      docxOutput,
      path.join(process.cwd(), "Note.docx"),
      payloadPath,
    ]);

    if (format === "docx") {
      const file = await readFile(docxOutput);
      return new NextResponse(file, {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="liv-oasis-resident-notes-${result.rows[0].resident_number}.docx"`,
        },
      });
    }

    await execFileAsync("soffice", [
      "--headless",
      "--convert-to",
      "pdf",
      "--outdir",
      work,
      docxOutput,
    ]);
    const file = await readFile(pdfOutput);
    const disposition = params.get("view") === "1" ? "inline" : "attachment";
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="liv-oasis-resident-notes-${result.rows[0].resident_number}.pdf"`,
      },
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
