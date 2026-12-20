"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LoadingState from "@/app/components/loading-state";
import ConfirmDialog from "@/app/components/confirm-dialog";
import ActionToast from "@/app/components/action-toast";

type PolicyFile = {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
};
type Policy = {
  id: string;
  title: string;
  category: string;
  summary: string | null;
  content: string;
  display_order?: number;
  is_published: boolean;
  files: PolicyFile[];
};
type DeleteConfirmation = {
  type: "policy" | "file";
  id: string;
  title: string;
  message: string;
};

const POLICY_HEADINGS = [
  "Client Rights, Safety and Service Delivery",
  "Human Resources and Volunteers",
  "OCS Checklists",
  "OCS Operations, Finance and Governance",
  "Privacy, Confidentiality, Recordkeeping",
  "Workplace Health, Safety and Risk Management",
];

function formatSize(value: number) {
  if (!value) return "";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

export default function PoliciesWorkspace({
  initialPolicies,
  canManage,
}: {
  initialPolicies: Policy[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState("");
  const [preview, setPreview] = useState<PolicyFile | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadingPolicyId, setUploadingPolicyId] = useState("");
  const [deletingFileId, setDeletingFileId] = useState("");
  const [deletingPolicyId, setDeletingPolicyId] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] =
    useState<DeleteConfirmation | null>(null);
  const policyEntries = [
    ...initialPolicies.map((policy) => ({ heading: policy.title, policy })),
    ...POLICY_HEADINGS.filter(
      (heading) =>
        !initialPolicies.some(
          (policy) => policy.title === heading || policy.category === heading,
        ),
    ).map((heading) => ({ heading, policy: undefined })),
  ];

  async function deletePolicy(id: string) {
    setError("");
    setNotice("");
    setDeletingPolicyId(id);
    try {
      const response = await fetch(
        `/api/policies?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Unable to delete policy");
        return;
      }
      setNotice("Policy section and its documents were deleted successfully.");
      router.refresh();
    } catch {
      setError("Unable to delete policy");
    } finally {
      setDeletingPolicyId("");
    }
  }

  async function deleteFile(id: string) {
    setError("");
    setNotice("");
    setDeletingFileId(id);
    try {
      const response = await fetch(`/api/files/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Unable to delete document");
        return;
      }
      setNotice("Document deleted successfully.");
      router.refresh();
    } catch {
      setError("Unable to delete document");
    } finally {
      setDeletingFileId("");
    }
  }

  async function createPolicy(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/policies", {
      method: editing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        editing
          ? {
              ...Object.fromEntries(
                new FormData(event.currentTarget).entries(),
              ),
              id: editing.id,
            }
          : Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to create policy");
    else {
      setShowForm(false);
      setEditing(null);
      router.refresh();
    }
    setSaving(false);
  }

  async function uploadFile(policyId: string, file: File) {
    setError("");
    setNotice("");
    setUploadingPolicyId(policyId);
    try {
      const presign = await fetch("/api/files/presign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          entityType: "policy",
          entityId: policyId,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
        }),
      });
      const signed = (await presign.json()) as {
        error?: string;
        documentId?: string;
        uploadUrl?: string;
      };
      if (!presign.ok || !signed.documentId || !signed.uploadUrl) {
        setError(signed.error ?? "Unable to prepare file upload");
        return;
      }
      const upload = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!upload.ok) {
        setError("File upload failed");
        return;
      }
      const complete = await fetch(`/api/files/${signed.documentId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "uploaded" }),
      });
      if (!complete.ok) {
        setError("File could not be finalized");
        return;
      }
      setNotice(`${file.name} was added successfully.`);
      router.refresh();
    } catch {
      setError("Unable to add document");
    } finally {
      setUploadingPolicyId("");
    }
  }

  function requestDeletePolicy(policy: Policy) {
    setDeleteConfirmation({
      type: "policy",
      id: policy.id,
      title: "Delete policy section?",
      message: `This will permanently delete "${policy.title}" and all attached PDF documents.`,
    });
  }

  function requestDeleteFile(file: PolicyFile) {
    setDeleteConfirmation({
      type: "file",
      id: file.id,
      title: "Delete document?",
      message: `This will permanently delete "${file.file_name}".`,
    });
  }

  async function confirmDeletion() {
    if (!deleteConfirmation) return;
    const confirmation = deleteConfirmation;
    if (confirmation.type === "policy") await deletePolicy(confirmation.id);
    else await deleteFile(confirmation.id);
    setDeleteConfirmation(null);
  }

  return (
    <main className="app-shell">
      {(notice || error) && (
        <ActionToast
          message={notice || error}
          tone={error ? "error" : "success"}
        />
      )}
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">LIV Oasis knowledge centre</span>
            <h1>Policies &amp; Procedures</h1>
          </div>
          {canManage ? (
            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
            >
              + Add policy
            </button>
          ) : (
            <a className="text-button" href="/">
              ← Back to overview
            </a>
          )}
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Guidance library</span>
              <h2>Policies &amp; procedures</h2>
            </div>
            <span className="status-pill ok">
              {policyEntries.length} policy sections
            </span>
          </div>
          <p className="page-intro">
            Select a heading to browse its PDF procedures. Staff can read or
            download; administrators can manage the library.
          </p>
          {error && <div className="form-error">{error}</div>}
          {notice && (
            <div className="form-success" role="status">
              {notice}
            </div>
          )}
          <section className="policy-list">
            {policyEntries.map(({ heading, policy }) => {
              if (!policy)
                return (
                  <article className="policy-card" key={heading}>
                    <div className="policy-card-trigger">
                      <span>
                        <span className="eyebrow">Policy section</span>
                        <strong>{heading}</strong>
                        <small>
                          No documents have been added to this section yet.
                        </small>
                      </span>
                    </div>
                  </article>
                );
              const open = openId === policy.id;
              return (
                <article
                  className={`policy-card ${open ? "is-open" : ""}`}
                  key={policy.id}
                >
                  <button
                    className="policy-card-trigger"
                    type="button"
                    onClick={() => setOpenId(open ? "" : policy.id)}
                    aria-expanded={open}
                  >
                    <span>
                      <span className="eyebrow">Policy section</span>
                      <strong>{policy.title}</strong>
                      <small>
                        {policy.summary ||
                          "Open this heading to view its PDF procedures."}
                      </small>
                    </span>
                    <b>{open ? "−" : "+"}</b>
                  </button>
                  {open && (
                    <div className="policy-card-body">
                      <div className="policy-content">
                        {policy.content.split(/\n{2,}/).map((paragraph) => (
                          <p key={paragraph}>{paragraph}</p>
                        ))}
                      </div>
                      <div className="policy-files">
                        <div className="panel-heading">
                          <div>
                            <span className="eyebrow">Supporting files</span>
                            <h3>Resources</h3>
                          </div>
                        </div>
                        {policy.files.length ? (
                          policy.files.map((file) => (
                            <div className="policy-file" key={file.id}>
                              <span className="policy-file-icon">▤</span>
                              <span>
                                <strong>{file.file_name}</strong>
                                <small>{formatSize(file.size_bytes)}</small>
                              </span>
                              <span className="policy-file-actions">
                                <button
                                  className="policy-action"
                                  type="button"
                                  onClick={() => {
                                    setPreviewLoading(true);
                                    setPreview(file);
                                  }}
                                >
                                  <span className="policy-action-icon">
                                    PDF
                                  </span>
                                  Read
                                </button>
                                <a
                                  className="policy-action"
                                  href={`/api/files/${file.id}`}
                                >
                                  <span className="policy-action-icon">↓</span>
                                  Download
                                </a>
                                {canManage && (
                                  <button
                                    className="policy-action policy-action-danger"
                                    type="button"
                                    disabled={deletingFileId === file.id}
                                    onClick={() => requestDeleteFile(file)}
                                  >
                                    <span className="policy-action-icon">
                                      ×
                                    </span>
                                    {deletingFileId === file.id
                                      ? "Deleting..."
                                      : "Delete"}
                                  </button>
                                )}
                              </span>
                            </div>
                          ))
                        ) : (
                          <p className="muted-copy">
                            No supporting files have been added yet.
                          </p>
                        )}
                        {canManage && (
                          <div className="policy-admin-actions">
                            <label
                              className={`file-upload-button${uploadingPolicyId === policy.id ? " is-busy" : ""}`}
                            >
                              {uploadingPolicyId === policy.id
                                ? "Adding PDF..."
                                : "+ Add PDF"}
                              <input
                                type="file"
                                accept=".pdf,application/pdf"
                                disabled={Boolean(uploadingPolicyId)}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  if (file) void uploadFile(policy.id, file);
                                  event.currentTarget.value = "";
                                }}
                              />
                            </label>
                            <button
                              className="text-button"
                              type="button"
                              onClick={() => {
                                setEditing(policy);
                                setShowForm(true);
                              }}
                            >
                              Edit section
                            </button>
                            <button
                              className="text-button danger-text"
                              type="button"
                              disabled={deletingPolicyId === policy.id}
                              onClick={() => requestDeletePolicy(policy)}
                            >
                              {deletingPolicyId === policy.id
                                ? "Deleting..."
                                : "Delete section"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(deleteConfirmation)}
        title={deleteConfirmation?.title ?? ""}
        message={deleteConfirmation?.message ?? ""}
        onCancel={() => setDeleteConfirmation(null)}
        onConfirm={confirmDeletion}
        busy={Boolean(
          deleteConfirmation &&
          ((deleteConfirmation.type === "file" &&
            deletingFileId === deleteConfirmation.id) ||
            (deleteConfirmation.type === "policy" &&
              deletingPolicyId === deleteConfirmation.id)),
        )}
      />
      {showForm && (
        <div
          className="resident-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <section
            className="resident-assignment-modal add-resident-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">Knowledge centre</span>
                <h3>
                  {editing ? "Edit policy section" : "Add policy section"}
                </h3>
              </div>
              <button
                className="icon-close"
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              >
                ×
              </button>
            </div>
            <form className="resident-form" onSubmit={createPolicy}>
              <div className="form-grid">
                <label>
                  Section title
                  <input
                    name="title"
                    required
                    defaultValue={editing?.title ?? ""}
                    placeholder="e.g. Client Rights, Saferty and Service Delivery"
                  />
                </label>
                <label>
                  Section heading
                  <select
                    name="category"
                    defaultValue={editing?.category ?? POLICY_HEADINGS[0]}
                  >
                    {POLICY_HEADINGS.map((heading) => (
                      <option key={heading}>{heading}</option>
                    ))}
                  </select>
                </label>
                <label className="full-span">
                  Short summary
                  <input
                    name="summary"
                    defaultValue={editing?.summary ?? ""}
                    placeholder="Describe this policy section"
                  />
                </label>
                <label className="full-span">
                  Section description
                  <textarea
                    name="content"
                    rows={6}
                    required
                    defaultValue={editing?.content ?? ""}
                    placeholder="Describe the section. The detailed procedures are attached as PDFs below."
                  />
                </label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="form-actions">
                <button
                  type="button"
                  className="subtle-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : "Create topic"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {preview && (
        <div
          className="resident-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPreview(null);
              setPreviewLoading(false);
            }
          }}
        >
          <section
            className="resident-assignment-modal policy-preview-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">File reader</span>
                <h3>{preview.file_name}</h3>
              </div>
              <button
                className="icon-close"
                type="button"
                onClick={() => {
                  setPreview(null);
                  setPreviewLoading(false);
                }}
              >
                ×
              </button>
            </div>
            {preview.mime_type === "application/pdf" ||
            preview.mime_type === "text/plain" ||
            preview.mime_type === "text/markdown" ? (
              <div className="policy-file-preview-wrap">
                {previewLoading && (
                  <div className="policy-file-preview-loading">
                    <LoadingState label="Loading document" compact />
                  </div>
                )}
                <iframe
                  className={`policy-file-preview${previewLoading ? " is-loading" : ""}`}
                  title={preview.file_name}
                  src={`/api/files/${preview.id}?preview=1`}
                  onLoad={() => setPreviewLoading(false)}
                />
              </div>
            ) : (
              <div className="policy-preview-fallback">
                <p>
                  This Word document is ready to download. It will not open in a
                  new tab.
                </p>
                <a className="primary-button" href={`/api/files/${preview.id}`}>
                  Download file
                </a>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
