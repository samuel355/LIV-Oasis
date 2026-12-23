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

export async function GET(
  _request: Request,
  context: { params: { id: string } },
) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("reports.export"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const authorizedResidentIds = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  if (authorizedResidentIds)
    return NextResponse.json(
      { error: "Handover exports are restricted to management users" },
      { status: 403 },
    );
  const result = await getPool().query(
    `SELECT h.id, h.shift_date, h.shift_type, h.residents_attention, h.health_concerns, h.medication_concerns, h.behavioural_concerns, h.outstanding_tasks, h.upcoming_appointments, h.general_instructions, u.full_name AS staff_name FROM shift_handover_notes h JOIN users u ON u.id = h.outgoing_staff_id WHERE h.id = $1`,
    [context.params.id],
  );
  const note = result.rows[0];
  if (!note)
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  const work = await mkdtemp(path.join(tmpdir(), "liv-note-"));
  const output = path.join(work, "liv-oasis-note.docx");
  const payloadPath = path.join(work, "payload.json");
  try {
    await writeFile(
      payloadPath,
      JSON.stringify({
        resident: "Assigned residents",
        residentNumber: "",
        shift: note.shift_type,
        date: formatDate(note.shift_date),
        staff: note.staff_name,
        observations: note.residents_attention,
        activities: note.upcoming_appointments,
        concerns: `${note.health_concerns || ""}\n${note.medication_concerns || ""}\n${note.behavioural_concerns || ""}`,
        actions: note.general_instructions,
        notes: note.outstanding_tasks,
        submittedAt: formatDateTime(new Date()),
      }),
    );
    await execFileAsync("python3", [
      path.join(process.cwd(), "scripts/export-note.py"),
      output,
      path.join(process.cwd(), "identity-design/template.docx"),
      payloadPath,
    ]);
    const file = await readFile(output);
    return new NextResponse(file, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="liv-oasis-shift-note-${context.params.id}.docx"`,
      },
    });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
