import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

function canAdmin(role: string) {
  return ["super_admin", "administrator", "institution_admin"].includes(role);
}

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await getPool().query(
    `SELECT e.*, creator.full_name AS creator_name, creator.email AS creator_email
     FROM community_events e LEFT JOIN users creator ON creator.id = e.created_by
     WHERE e.institution_id = $1 ORDER BY e.event_date DESC, e.created_at DESC`,
    [session.institutionId],
  );
  return NextResponse.json({ events: result.rows });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.title?.trim() || !body.eventDate)
    return NextResponse.json(
      { error: "Title and event date are required" },
      { status: 400 },
    );
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO community_events (institution_id, title, event_date, category, location, summary, participants, reflections, created_by, updated_by)
     VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8, $9, $9) RETURNING id`,
    [
      session.institutionId,
      body.title.trim(),
      body.eventDate,
      body.category || "community",
      body.location || "",
      body.summary || "",
      body.participants || "",
      body.reflections || "",
      session.id,
    ],
  );
  return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json()) as Record<string, string>;
  if (!body.id || !body.title?.trim() || !body.eventDate)
    return NextResponse.json(
      { error: "Event, title, and date are required" },
      { status: 400 },
    );
  const result = await getPool().query(
    `UPDATE community_events SET title=$2, event_date=$3::date, category=$4, location=$5, summary=$6,
      participants=$7, reflections=$8, updated_by=$9, updated_at=now()
     WHERE id=$1 AND institution_id=$10 RETURNING id`,
    [
      body.id,
      body.title.trim(),
      body.eventDate,
      body.category || "community",
      body.location || "",
      body.summary || "",
      body.participants || "",
      body.reflections || "",
      session.id,
      session.institutionId,
    ],
  );
  if (!result.rowCount)
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAdmin(session.role))
    return NextResponse.json(
      { error: "Only administrators can delete events" },
      { status: 403 },
    );
  const id = new URL(request.url).searchParams.get("id");
  if (!id)
    return NextResponse.json({ error: "Event is required" }, { status: 400 });
  await getPool().query(
    "DELETE FROM community_events WHERE id = $1 AND institution_id = $2",
    [id, session.institutionId],
  );
  return NextResponse.json({ ok: true });
}
