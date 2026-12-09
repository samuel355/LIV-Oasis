"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type PolicyFile = { id: string; file_name: string; mime_type: string; size_bytes: number };
type Policy = {
  id: string; title: string; category: string; summary: string | null; content: string;
  is_published: boolean; files: PolicyFile[];
};

function formatSize(value: number) {
  if (!value) return "";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export default function PoliciesWorkspace({ initialPolicies, canManage }: { initialPolicies: Policy[]; canManage: boolean }) {
  const router = useRouter();
  const [openId, setOpenId] = useState(initialPolicies[0]?.id ?? "");
  const [preview, setPreview] = useState<PolicyFile | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function createPolicy(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const response = await fetch("/api/policies", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries()))
    });
    const result = await response.json() as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to create policy");
    else { setShowForm(false); router.refresh(); }
    setSaving(false);
  }

  async function uploadFile(policyId: string, file: File) {
    setError("");
    const presign = await fetch("/api/files/presign", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ entityType: "policy", entityId: policyId, fileName: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size })
    });
    const signed = await presign.json() as { error?: string; documentId?: string; uploadUrl?: string };
    if (!presign.ok || !signed.documentId || !signed.uploadUrl) { setError(signed.error ?? "Unable to prepare file upload"); return; }
    const upload = await fetch(signed.uploadUrl, { method: "PUT", headers: { "content-type": file.type || "application/octet-stream" }, body: file });
    if (!upload.ok) { setError("File upload failed"); return; }
    const complete = await fetch(`/api/files/${signed.documentId}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "uploaded" })
    });
    if (!complete.ok) { setError("File could not be finalized"); return; }
    router.refresh();
  }

  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div><span className="eyebrow">LIV Oasis knowledge centre</span><h1>Policies &amp; Procedures</h1></div>
          {canManage ? <button className="primary-button" onClick={() => setShowForm(true)}>+ Add policy</button> : <a className="text-button" href="/">← Back to overview</a>}
        </header>
        <div className="page-body">
          <div className="heading-row"><div><span className="eyebrow">Guidance library</span><h2>Find the answer you need</h2></div><span className="status-pill ok">{initialPolicies.length} published topics</span></div>
          <p className="page-intro">Read operational guidance, FAQs, and procedures without leaving the application.</p>
          {error && <div className="form-error">{error}</div>}
          <section className="policy-list">
            {initialPolicies.map((policy) => {
              const open = openId === policy.id;
              return <article className={`policy-card ${open ? "is-open" : ""}`} key={policy.id}>
                <button className="policy-card-trigger" type="button" onClick={() => setOpenId(open ? "" : policy.id)} aria-expanded={open}>
                  <span><span className="eyebrow">{policy.category}</span><strong>{policy.title}</strong><small>{policy.summary || "Open this topic for details and supporting files."}</small></span>
                  <b>{open ? "−" : "+"}</b>
                </button>
                {open && <div className="policy-card-body">
                  <div className="policy-content">{policy.content.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
                  <div className="policy-files">
                    <div className="panel-heading"><div><span className="eyebrow">Supporting files</span><h3>Resources</h3></div></div>
                    {policy.files.length ? policy.files.map((file) => <div className="policy-file" key={file.id}>
                      <span className="policy-file-icon">▤</span><span><strong>{file.file_name}</strong><small>{file.mime_type} · {formatSize(file.size_bytes)}</small></span>
                      <button className="subtle-button" type="button" onClick={() => setPreview(file)}>Read</button>
                      <a className="text-button" href={`/api/files/${file.id}`}>Download</a>
                    </div>) : <p className="muted-copy">No supporting files have been added yet.</p>}
                    {canManage && <label className="file-upload-button">+ Add file<input type="file" accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadFile(policy.id, file); event.currentTarget.value = ""; }} /></label>}
                  </div>
                </div>}
              </article>;
            })}
          </section>
        </div>
      </section>
      {showForm && <div className="resident-modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
        <section className="resident-assignment-modal add-resident-modal" role="dialog" aria-modal="true">
          <div className="resident-modal-head"><div><span className="eyebrow">Knowledge centre</span><h3>Add policy or FAQ</h3></div><button className="icon-close" type="button" onClick={() => setShowForm(false)}>×</button></div>
          <form className="resident-form" onSubmit={createPolicy}><div className="form-grid">
            <label>Topic title<input name="title" required placeholder="e.g. Medication refusal procedure" /></label>
            <label>Category<input name="category" defaultValue="General" /></label>
            <label className="full-span">Short summary<input name="summary" placeholder="One sentence shown before the topic is opened" /></label>
            <label className="full-span">Content<textarea name="content" rows={10} required placeholder="Write the policy, procedure, or FAQ answer here. Separate paragraphs with a blank line." /></label>
          </div>{error && <div className="form-error">{error}</div>}<div className="form-actions"><button type="button" className="subtle-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving..." : "Create topic"}</button></div></form>
        </section>
      </div>}
      {preview && <div className="resident-modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
        <section className="resident-assignment-modal policy-preview-modal" role="dialog" aria-modal="true"><div className="resident-modal-head"><div><span className="eyebrow">File reader</span><h3>{preview.file_name}</h3></div><button className="icon-close" type="button" onClick={() => setPreview(null)}>×</button></div>
          {preview.mime_type === "application/pdf" || preview.mime_type === "text/plain" || preview.mime_type === "text/markdown" ? <iframe className="policy-file-preview" title={preview.file_name} src={`/api/files/${preview.id}?preview=1`} /> : <div className="policy-preview-fallback"><p>This Word document is ready to download. It will not open in a new tab.</p><a className="primary-button" href={`/api/files/${preview.id}`}>Download file</a></div>}
        </section>
      </div>}
    </main>
  );
}
