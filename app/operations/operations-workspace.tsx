"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";

type Props = {
  cleaning: Record<string, string>[];
  maintenance: Record<string, string>[];
  inventory: Record<string, string>[];
};

export default function OperationsWorkspace({
  cleaning,
  maintenance,
  inventory,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"cleaning" | "maintenance" | "inventory">(
    "cleaning",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/operations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save operation");
    else {
      event.currentTarget.reset();
      router.refresh();
    }
    setSaving(false);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">O</div>
          <div>
            <strong>OASIS</strong>
            <span>Living Health Services</span>
          </div>
        </div>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">House operations</span>
            <h1>House operations</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Daily records</span>
              <h2>Daily operations</h2>
            </div>
            <span className="status-pill ok">Live records</span>
          </div>
          <div className="segmented-control">
            <button
              className={tab === "cleaning" ? "selected" : ""}
              onClick={() => setTab("cleaning")}
            >
              Cleaning checklist
            </button>
            <button
              className={tab === "maintenance" ? "selected" : ""}
              onClick={() => setTab("maintenance")}
            >
              Maintenance
            </button>
            <button
              className={tab === "inventory" ? "selected" : ""}
              onClick={() => setTab("inventory")}
            >
              Food inventory
            </button>
          </div>
          {tab === "cleaning" && (
            <Records
              title="Cleaning activity"
              count={cleaning.length}
              headers={["Area", "Date", "Completed by", "Status"]}
              rows={cleaning.map((item) => [
                <>
                  <strong>{item.area}</strong>
                  <span className="table-sub">{item.notes || "No notes"}</span>
                </>,
                <ClientDate value={item.checklist_date} mode="date" />,
                item.staff_name,
                <span className="status-pill ok">{item.status}</span>,
              ])}
            />
          )}
          {tab === "maintenance" && (
            <Records
              title="Maintenance queue"
              count={maintenance.length}
              headers={["Issue", "Priority", "Reported", "Status"]}
              rows={maintenance.map((item) => [
                <strong>{item.issue}</strong>,
                <span
                  className={`status-pill ${item.priority === "critical" || item.priority === "high" ? "warn" : "ok"}`}
                >
                  {item.priority}
                </span>,
                <ClientDate value={item.reported_at} />,
                item.status,
              ])}
            />
          )}
          {tab === "inventory" && (
            <Records
              title="Food and grocery stock"
              count={inventory.length}
              headers={["Item", "Quantity", "Expiry", "Storage", "Status"]}
              rows={inventory.map((item) => [
                <>
                  <strong>{item.item_name}</strong>
                  <span className="table-sub">{item.category}</span>
                </>,
                `${item.quantity} ${item.unit}`,
                item.expiry_date ? (
                  <ClientDate value={item.expiry_date} mode="date" />
                ) : (
                  "No expiry"
                ),
                item.storage_location || "Not recorded",
                <span
                  className={`status-pill ${item.status === "expired" || item.status === "low_stock" ? "warn" : "ok"}`}
                >
                  {item.status.replaceAll("_", " ")}
                </span>,
              ])}
            />
          )}
        </div>
      </section>
    </main>
  );
}

function OperationsForm({
  type,
  error,
  saving,
  onSubmit,
}: {
  type: "cleaning" | "maintenance" | "inventory";
  error: string;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form className="panel resident-form" onSubmit={onSubmit}>
      <input type="hidden" name="type" value={type} />
      <div className="panel-heading">
        <div>
          <span className="eyebrow">
            {type === "cleaning"
              ? "Housekeeping"
              : type === "maintenance"
                ? "Property care"
                : "Food and dietary safety"}
          </span>
          <h3>
            {type === "cleaning"
              ? "Complete a checklist item"
              : type === "maintenance"
                ? "Report maintenance issue"
                : "Record food inventory"}
          </h3>
        </div>
        <span className="status-pill ok">Database record</span>
      </div>
      <div className="form-grid">
        {type === "cleaning" && (
          <>
            <label>
              Area
              <select name="area" defaultValue="Kitchen">
                {[
                  "Bedrooms",
                  "Bathrooms",
                  "Kitchen",
                  "Dining area",
                  "Living room",
                  "Common areas",
                  "Laundry",
                ].map((area) => (
                  <option key={area}>{area}</option>
                ))}
              </select>
            </label>
            <label>
              Checklist date
              <input name="checklistDate" type="date" />
            </label>
            <label>
              Notes
              <input name="notes" />
            </label>
          </>
        )}
        {type === "maintenance" && (
          <>
            <label>
              Priority
              <select name="priority" defaultValue="normal">
                <option>low</option>
                <option>normal</option>
                <option>high</option>
                <option>critical</option>
              </select>
            </label>
            <label className="full-span">
              Issue description
              <textarea
                name="issue"
                rows={3}
                required
                placeholder="Describe the issue and location."
              />
            </label>
          </>
        )}
        {type === "inventory" && (
          <>
            <label>
              Item name
              <input name="itemName" required placeholder="e.g. Whole milk" />
            </label>
            <label>
              Category
              <select name="category" defaultValue="food">
                <option>food</option>
                <option>beverage</option>
                <option>household</option>
                <option>dietary_supply</option>
              </select>
            </label>
            <label>
              Quantity
              <input
                name="quantity"
                type="number"
                min="0"
                step="0.01"
                required
              />
            </label>
            <label>
              Unit
              <input name="unit" required placeholder="cartons, cans, kg" />
            </label>
            <label>
              Expiry date
              <input name="expiryDate" type="date" />
            </label>
            <label>
              Storage location
              <input name="storageLocation" placeholder="Pantry shelf 2" />
            </label>
            <label className="full-span">
              Dietary notes
              <textarea
                name="dietaryNotes"
                rows={2}
                placeholder="Allergen or resident-specific dietary information."
              />
            </label>
          </>
        )}
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button className="primary-button" disabled={saving}>
          {saving
            ? "Saving..."
            : type === "cleaning"
              ? "Mark complete"
              : type === "maintenance"
                ? "Submit request"
                : "Save inventory item"}
        </button>
      </div>
    </form>
  );
}

function Records({
  title,
  count,
  headers,
  rows,
}: {
  title: string;
  count: number;
  headers: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Operational history</span>
          <h3>{title}</h3>
        </div>
        <span className="status-pill ok">{count} records</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
