import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import OperationsWorkspace from "./operations-workspace";

export default async function OperationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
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
  const normalizedCleaning = cleaning.rows.map((item) => ({
    ...item,
    checklist_date:
      item.checklist_date instanceof Date
        ? item.checklist_date.toISOString()
        : String(item.checklist_date),
  }));
  const normalizedMaintenance = maintenance.rows.map((item) => ({
    ...item,
    reported_at:
      item.reported_at instanceof Date
        ? item.reported_at.toISOString()
        : String(item.reported_at),
  }));
  const normalizedInventory = inventory.rows.map((item) => ({
    ...item,
    expiry_date:
      item.expiry_date instanceof Date
        ? item.expiry_date.toISOString()
        : item.expiry_date,
  }));
  return (
    <OperationsWorkspace
      cleaning={normalizedCleaning}
      maintenance={normalizedMaintenance}
      inventory={normalizedInventory}
    />
  );
}
