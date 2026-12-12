"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import SearchableSelect from "@/app/components/searchable-select";
import TableActionMenu from "@/app/components/table-action-menu";

type RecordType = Record<string, string | null>;

export default function BehaviourWorkspace({ residents, initialRecords, canManage }: { residents: { id: string; resident_number: string; full_name: string }[]; initialRecords: RecordType[]; canManage: boolean }) {
  const router = useRouter();
  const [records, setRecords] = useState(initialRecords);
  const [editing, setEditing] = useState<RecordType | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const response = await fetch("/api/behaviour", { method: editing ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(editing ? { ...values, id: editing.id } : values) });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save behaviour record");
    else { setEditing(null); router.refresh(); }
    setSaving(false);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this behaviour tracking record?")) return;
    await fetch(`/api/behaviour?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setRecords(records.filter((record) => record.id !== id)); router.refresh();
  }

  const value = (key: string) => editing?.[key] ?? "";
  return <main className="app-shell"><section className="content"><header className="topbar"><div><span className="eyebrow">Resident care documentation</span><h1>Behaviour Tracking</h1></div><a className="text-button" href="/">← Back to overview</a></header><section className="page-body">
    <div className="heading-row"><div><span className="eyebrow">ABC documentation</span><h2>Behaviour tracking</h2><p className="page-intro">Record objective observations and preserve the full follow-up history.</p></div>{canManage && <button className="primary-button" onClick={() => setEditing({})}>+ New tracking form</button>}</div>
    <section className="panel table-panel"><div className="panel-heading"><div><span className="eyebrow">Respectful records</span><h3>Behaviour tracking history</h3></div><span className="status-pill ok">{records.length} records</span></div><div className="table-wrap"><table><thead><tr><th>Date</th><th>Resident</th><th>Behaviour</th><th>Intensity</th><th>Location</th><th>Outcome</th><th /></tr></thead><tbody>{records.map((record) => <tr key={String(record.id)}><td><ClientDate value={record.observed_at} /></td><td><strong>{record.resident_name}</strong><span className="table-sub">{record.staff_name}</span></td><td>{record.behaviour}</td><td>{record.intensity || "Moderate"}</td><td>{record.location || "Not recorded"}</td><td>{record.outcome || "Not recorded"}</td><td><TableActionMenu actions={[
      { label: "Export as PDF", href: `/api/exports/behaviour/${String(record.id)}?format=pdf` },
      { label: "Export as Word", href: `/api/exports/behaviour/${String(record.id)}?format=docx` },
      ...(canManage ? [
        { label: "Edit record", onSelect: () => setEditing(record) },
        { label: "Delete record", danger: true, onSelect: () => void remove(String(record.id)) }
      ] : [])
    ]} /></td></tr>)}</tbody></table></div></section>
    {editing && <div className="resident-modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}><section className="resident-assignment-modal add-resident-modal" role="dialog" aria-modal="true"><div className="resident-modal-head"><div><span className="eyebrow">Behaviour tracking form</span><h3>{editing.id ? "Edit tracking record" : "New tracking record"}</h3></div><button type="button" className="icon-close" onClick={() => setEditing(null)}>×</button></div><form className="resident-form" onSubmit={submit}><div className="form-grid">{editing.id ? <input type="hidden" name="residentId" value={editing.resident_id ?? ""} /> : <label>Client<SearchableSelect name="residentId" required placeholder="Search residents" options={residents.map((resident) => ({ value: resident.id, label: `${resident.full_name} · ${resident.resident_number}` }))} /></label>}<label>Date<input name="observedAt" type="datetime-local" required defaultValue={value("observed_at")?.slice(0, 16) ?? ""} /></label><label>Staff<input value={editing.staff_name ?? "Current staff member"} readOnly /></label><label>Location<input name="location" defaultValue={value("location") ?? ""} /></label><label>Start<input name="startedAt" type="datetime-local" defaultValue={value("started_at")?.slice(0, 16) ?? ""} /></label><label>End<input name="endedAt" type="datetime-local" defaultValue={value("ended_at")?.slice(0, 16) ?? ""} /></label><label>Intensity<select name="intensity" defaultValue={value("intensity") || "Moderate"}><option>Low</option><option>Moderate</option><option>High</option><option>Critical</option></select></label><label className="full-span">Behaviours<textarea name="behaviour" rows={2} required defaultValue={value("behaviour") ?? ""} /></label><label className="full-span">Antecedents<textarea name="antecedent" rows={2} defaultValue={value("antecedent") ?? ""} /></label><label className="full-span">Description<textarea name="description" rows={3} defaultValue={value("description") ?? ""} /></label><label className="full-span">Interventions<textarea name="interventions" rows={3} defaultValue={value("interventions") ?? value("intervention_used") ?? ""} /></label><label className="full-span">Outcome<textarea name="outcome" rows={2} defaultValue={value("outcome") ?? ""} /></label><label className="full-span">Follow-up<textarea name="followUp" rows={2} defaultValue={value("follow_up") ?? ""} /></label><label className="full-span">Additional notes<textarea name="additionalNotes" rows={2} defaultValue={value("additional_notes") ?? ""} /></label></div>{error && <div className="form-error">{error}</div>}<div className="form-actions"><button type="button" className="subtle-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save tracking record"}</button></div></form></section></div>}
  </section></section></main>;
}
