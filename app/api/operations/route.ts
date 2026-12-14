import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("operations.view"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [cleaning, maintenance, inventory] = await Promise.all([
    getPool().query(
      `SELECT c.id, c.area, c.checklist_date, c.status, c.notes, u.full_name AS staff_name FROM cleaning_checklists c JOIN users u ON u.id = c.completed_by ORDER BY c.checklist_date DESC, c.area`,
    ),
    getPool().query(
      `SELECT m.id, m.issue, m.priority, m.status, m.reported_at, u.full_name AS reported_by_name FROM maintenance_requests m JOIN users u ON u.id = m.reported_by ORDER BY m.reported_at DESC`,
    ),
    getPool().query(
      `SELECT i.id, i.item_name, i.category, i.quantity, i.unit, i.expiry_date, i.storage_location, i.status FROM inventory_items i ORDER BY i.expiry_date NULLS LAST, i.item_name`,
    ),
  ]);
  return NextResponse.json({
    cleaning: cleaning.rows,
    maintenance: maintenance.rows,
    inventory: inventory.rows,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await getUserPermissions(session.id)).includes("operations.manage"))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as Record<string, string>;
  if (body.type === "cleaning") {
    if (!body.area)
      return NextResponse.json({ error: "Area is required" }, { status: 400 });
    const facility = await getPool().query<{ id: string }>(
      "SELECT id FROM facilities WHERE status = 'active' ORDER BY name LIMIT 1",
    );
    if (!facility.rows[0])
      return NextResponse.json(
        { error: "Operations storage is not configured" },
        { status: 500 },
      );
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO cleaning_checklists (facility_id, area, checklist_date, completed_by, notes)
       VALUES ($1, $2, COALESCE(NULLIF($3, '')::date, current_date), $4, $5) RETURNING id`,
      [
        facility.rows[0].id,
        body.area,
        body.checklistDate || "",
        session.id,
        body.notes || "",
      ],
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  }
  if (body.type === "maintenance") {
    if (!body.issue)
      return NextResponse.json({ error: "Issue is required" }, { status: 400 });
    const facility = await getPool().query<{ id: string }>(
      "SELECT id FROM facilities WHERE status = 'active' ORDER BY name LIMIT 1",
    );
    if (!facility.rows[0])
      return NextResponse.json(
        { error: "Operations storage is not configured" },
        { status: 500 },
      );
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO maintenance_requests (facility_id, issue, priority, reported_by)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [facility.rows[0].id, body.issue, body.priority || "normal", session.id],
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  }
  if (body.type === "inventory") {
    if (!body.itemName || !body.quantity || !body.unit)
      return NextResponse.json(
        { error: "Item, quantity, and unit are required" },
        { status: 400 },
      );
    const facility = await getPool().query<{ id: string }>(
      "SELECT id FROM facilities WHERE status = 'active' ORDER BY name LIMIT 1",
    );
    if (!facility.rows[0])
      return NextResponse.json(
        { error: "Operations storage is not configured" },
        { status: 500 },
      );
    const quantity = Number(body.quantity);
    if (!Number.isFinite(quantity) || quantity < 0)
      return NextResponse.json(
        { error: "Quantity must be a non-negative number" },
        { status: 400 },
      );
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO inventory_items (facility_id, item_name, category, quantity, unit, expiry_date, storage_location, dietary_notes, status, recorded_by)
       VALUES ($1, $2, $3, $4, $5, NULLIF($6, '')::date, $7, $8, CASE WHEN $4 = 0 THEN 'out_of_stock' WHEN $4 < 2 THEN 'low_stock' ELSE 'in_stock' END, $9)
       RETURNING id`,
      [
        facility.rows[0].id,
        body.itemName,
        body.category || "food",
        quantity,
        body.unit,
        body.expiryDate || "",
        body.storageLocation || "",
        body.dietaryNotes || "",
        session.id,
      ],
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  }
  return NextResponse.json(
    { error: "Invalid operation type" },
    { status: 400 },
  );
}
