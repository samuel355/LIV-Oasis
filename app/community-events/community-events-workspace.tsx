"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/app/components/confirm-dialog";
import ClientDate from "@/app/components/client-date";
import ActionToast from "@/app/components/action-toast";

type EventRecord = Record<string, string | null> & { id: string };

export default function CommunityEventsWorkspace({ initialEvents, canEdit, canAdmin }: { initialEvents: EventRecord[]; canEdit: boolean; canAdmin: boolean }) {
  const router = useRouter();
  const [events, setEvents] = useState(initialEvents);
  const [editing, setEditing] = useState<EventRecord | null>(null);
  const [confirmId, setConfirmId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const response = await fetch("/api/community-events", { method: editing?.id ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(editing?.id ? { ...values, id: editing.id } : values) });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save event");
    else { setEditing(null); setNotice(editing?.id ? "Community post updated successfully." : "Community post published successfully."); router.refresh(); }
    setSaving(false);
  }

  async function remove(id: string) {
    setDeleting(true); setError("");
    const response = await fetch(`/api/community-events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (response.ok) { setEvents((current) => current.filter((item) => item.id !== id)); setConfirmId(""); setNotice("Community post deleted successfully."); router.refresh(); }
    else { const result = await response.json() as { error?: string }; setError(result.error ?? "Unable to delete community post"); }
    setDeleting(false);
  }

  return <main className="app-shell"><section className="content"><header className="topbar"><div><span className="eyebrow">Shared community journal</span><h1>Cultural &amp; Community Events</h1></div>{canEdit ? <button className="primary-button" onClick={() => setEditing({ id: "" })}>+ New event post</button> : <a className="text-button" href="/">← Back to overview</a>}</header><div className="page-body">{(notice || error) && <ActionToast message={notice || error} tone={error ? "error" : "success"} />}<div className="heading-row"><div><span className="eyebrow">Institution blog</span><h2>Culture, community &amp; belonging</h2><p className="page-intro">All authorized users can share cultural celebrations, outings, and community moments with the care team.</p></div><span className="status-pill ok">{events.length} posts</span></div><section className="blog-grid">{events.length ? events.map((item) => <article className="blog-card" key={item.id}><div className="blog-card-top"><span className="status-pill">{item.category}</span><ClientDate value={item.event_date} mode="date" /></div><h3>{item.title}</h3><p>{item.summary || "No summary recorded."}</p><small>{item.location || "Location not recorded"}{item.creator_name ? ` · Posted by ${item.creator_name}` : ""}</small><div className="blog-card-actions"><button className="text-button" onClick={() => setEditing(item)}>Edit</button>{canAdmin && <><button className="text-button danger-text" onClick={() => setConfirmId(item.id)}>Delete</button><button className="text-button" onClick={() => { window.print(); }}>Print</button></>}</div></article>) : <div className="empty-state compact">No cultural or community posts yet.</div>}</section></div></section>{editing && <div className="resident-modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}><section className="resident-assignment-modal add-resident-modal" role="dialog" aria-modal="true"><div className="resident-modal-head"><div><span className="eyebrow">Community blog</span><h3>{editing.id ? "Edit event post" : "New event post"}</h3></div><button className="icon-close" type="button" onClick={() => setEditing(null)}>×</button></div><form className="resident-form" onSubmit={submit}><div className="form-grid"><label>Title<input name="title" required defaultValue={editing.title ?? ""} placeholder="e.g. Indigenous Peoples Day celebration" /></label><label>Event date<input name="eventDate" type="date" required defaultValue={editing.event_date?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} /></label><label>Category<select name="category" defaultValue={editing.category ?? "community"}><option value="cultural">Cultural</option><option value="community">Community</option><option value="outing">Outing</option><option value="celebration">Celebration</option><option value="other">Other</option></select></label><label>Location<input name="location" defaultValue={editing.location ?? ""} /></label><label className="full-span">Summary<textarea name="summary" rows={3} required defaultValue={editing.summary ?? ""} /></label><label className="full-span">Residents / participants<textarea name="participants" rows={2} defaultValue={editing.participants ?? ""} /></label><label className="full-span">Reflections and outcomes<textarea name="reflections" rows={4} defaultValue={editing.reflections ?? ""} /></label></div>{error && <div className="form-error">{error}</div>}<div className="form-actions"><button type="button" className="modal-cancel-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save post"}</button></div></form></section></div>}<ConfirmDialog open={Boolean(confirmId)} title="Delete event post?" message="This cultural or community event post will be permanently deleted." onCancel={() => setConfirmId("")} onConfirm={() => remove(confirmId)} busy={deleting} /></main>;
}
