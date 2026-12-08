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

export async function GET(request: Request, context: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("reports.export")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const result = await getPool().query(
    `SELECT d.id, to_char(d.entry_date, 'YYYY-MM-DD') AS entry_date, d.entry_time, d.shift,
            d.general_presentation, d.mood, d.physical_wellbeing, d.activities,
            d.support_provided, d.support_outcome, d.additional_notes,
            staff.id AS staff_id, staff.full_name AS staff_name,
            r.id AS resident_id, r.full_name AS resident_name, r.resident_number
     FROM daily_care_logs d
     JOIN residents r ON r.id = d.resident_id
     JOIN users staff ON staff.id = d.staff_user_id
     WHERE d.id = $1`,
    [context.params.id]
  );
  const note = result.rows[0];
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  if (residentIds && !residentIds.includes(note.resident_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const observations = [
    note.general_presentation && `General presentation: ${note.general_presentation}`,
    note.mood && `Mood: ${note.mood}`,
    note.physical_wellbeing && `Physical wellbeing: ${note.physical_wellbeing}`,
    note.activities && `Activities: ${note.activities}`,
    note.additional_notes && `Additional notes: ${note.additional_notes}`
  ].filter(Boolean).join("\n\n");
  const work = await mkdtemp(path.join(tmpdir(), "liv-resident-note-"));
  const docxOutput = path.join(work, "liv-oasis-resident-note.docx");
  const pdfOutput = path.join(work, "liv-oasis-resident-note.pdf");
  const payloadPath = path.join(work, "payload.json");
  try {
    await writeFile(payloadPath, JSON.stringify({
      resident: note.resident_name,
      residentNumber: note.resident_number,
      shift: note.shift,
      date: formatDate(`${note.entry_date}T${note.entry_time}`),
      staff: note.staff_name,
      observations,
      actions: note.support_provided,
      notes: note.support_outcome || note.additional_notes,
      submittedAt: formatDateTime(new Date())
    }));
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-resident-note.py"),
      docxOutput,
      path.join(process.cwd(), "Note.docx"),
      payloadPath
    ]);
    await execFileAsync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", work, docxOutput]);
    const file = await readFile(pdfOutput);
    const disposition = new URL(request.url).searchParams.get("view") === "1" ? "inline" : "attachment";
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="liv-oasis-resident-note-${note.resident_number}.pdf"`
      }
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
