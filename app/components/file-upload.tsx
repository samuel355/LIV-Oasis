"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { attachmentAccept, isAllowedAttachment } from "@/lib/file-types";

const MAX_FILE_SIZE = 250 * 1024 * 1024;
type DocumentRecord = {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  category: string;
  expires_on: string | null;
  uploaded_at: string;
};

export default function FileUpload({
  entityType,
  entityId,
}: {
  entityType: string;
  entityId: string;
}) {
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [previewDocument, setPreviewDocument] =
    useState<DocumentRecord | null>(null);
  const [category, setCategory] = useState("supporting_record");
  const [expiresOn, setExpiresOn] = useState("");

  async function loadDocuments() {
    const response = await fetch(
      `/api/files?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
    );
    if (!response.ok) return;
    setDocuments(
      ((await response.json()) as { documents: DocumentRecord[] }).documents,
    );
  }

  useEffect(() => {
    void loadDocuments();
  }, [entityType, entityId]);

  function canPreview(document: DocumentRecord) {
    return (
      document.mime_type === "application/pdf" ||
      document.mime_type.startsWith("image/")
    );
  }

  function formatSize(size: number) {
    if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!isAllowedAttachment(file.name, file.type)) {
      setMessage("Only images, PDF files, and Word documents are supported.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setMessage("Files must be 250 MB or smaller.");
      return;
    }
    setUploading(true);
    setProgress(0);
    setMessage("Preparing secure upload...");
    try {
      const presign = await fetch("/api/files/presign", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          entityType,
          entityId,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          category,
          expiresOn,
        }),
      });
      const result = (await presign.json()) as {
        documentId?: string;
        uploadUrl?: string;
        error?: string;
      };
      if (!presign.ok || !result.documentId || !result.uploadUrl)
        throw new Error(result.error ?? "Unable to prepare upload");
      await new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("PUT", result.uploadUrl as string);
        request.setRequestHeader(
          "content-type",
          file.type || "application/octet-stream",
        );
        request.upload.onprogress = (progressEvent) => {
          if (progressEvent.lengthComputable)
            setProgress(
              Math.round((progressEvent.loaded / progressEvent.total) * 100),
            );
        };
        request.onload = () =>
          request.status >= 200 && request.status < 300
            ? resolve()
            : reject(new Error("Storage upload failed"));
        request.onerror = () => reject(new Error("Storage upload failed"));
        request.send(file);
      });
      await fetch(`/api/files/${result.documentId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "uploaded" }),
      });
      setProgress(100);
      setMessage(`${file.name} uploaded successfully.`);
      await loadDocuments();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="file-upload">
      <div className="document-upload-meta">
        <label>
          Document category
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="care_plan">Care plan</option>
            <option value="behaviour_support">Behaviour support plan</option>
            <option value="medical">Medical</option>
            <option value="identity">Identity</option>
            <option value="consent">Consent</option>
            <option value="assessment">Assessment</option>
            <option value="supporting_record">Supporting record</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Expiry date (optional)
          <input
            type="date"
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
        </label>
      </div>
      <label className="file-drop">
        <span className="file-icon">↥</span>
        <span>
          <strong>
            {uploading
              ? `Uploading securely · ${progress}%`
              : "Attach an image, PDF, or Word document"}
          </strong>
          <small>Images, PDF, DOC, or DOCX · maximum 250 MB</small>
        </span>
        <input
          type="file"
          accept={attachmentAccept}
          onChange={upload}
          disabled={uploading}
        />
      </label>
      {uploading && (
        <div className="upload-progress">
          <span style={{ width: `${progress}%` }} />
        </div>
      )}
      {message && <span className="file-message">{message}</span>}
      {documents.length > 0 && (
        <div className="document-list">
          <strong>Attached documents</strong>
          {documents.map((document) => (
            <div
              className="document-row"
              key={document.id}
            >
              <div className="document-row-info">
                <span className="document-type-badge">
                  {document.mime_type === "application/pdf"
                    ? "PDF"
                    : document.mime_type.includes("word")
                      ? "DOC"
                      : document.mime_type.startsWith("image/")
                        ? "IMG"
                        : "FILE"}
                </span>
                <div>
                  <strong>{document.file_name}</strong>
                  <small>
                    {document.category.replaceAll("_", " ")} ·{" "}
                    {formatSize(document.size_bytes)}
                    {document.expires_on
                      ? ` · Expires ${new Date(`${document.expires_on}T00:00:00`).toLocaleDateString()}`
                      : ""}
                  </small>
                </div>
              </div>
              <div className="document-row-actions">
                {canPreview(document) && (
                  <button
                    type="button"
                    className="document-action-button"
                    onClick={() => setPreviewDocument(document)}
                  >
                    Preview
                  </button>
                )}
                <a
                  className="document-action-button secondary"
                  href={`/api/files/${document.id}`}
                >
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
      {previewDocument && (
        <div
          className="document-preview-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewDocument(null);
          }}
        >
          <section
            className="document-preview-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-preview-title"
          >
            <div className="document-preview-header">
              <div>
                <span className="eyebrow">Document preview</span>
                <h3 id="document-preview-title">
                  {previewDocument.file_name}
                </h3>
              </div>
              <button
                type="button"
                className="icon-close"
                aria-label="Close document preview"
                onClick={() => setPreviewDocument(null)}
              >
                ×
              </button>
            </div>
            <div className="document-preview-content">
              {previewDocument.mime_type.startsWith("image/") ? (
                <img
                  src={`/api/files/${previewDocument.id}?preview=1`}
                  alt={previewDocument.file_name}
                />
              ) : (
                <iframe
                  title={previewDocument.file_name}
                  src={`/api/files/${previewDocument.id}?preview=1`}
                />
              )}
            </div>
            <div className="document-preview-footer">
              <span>
                {previewDocument.mime_type === "application/pdf"
                  ? "PDF document"
                  : "Image preview"}
              </span>
              <a
                className="primary-button"
                href={`/api/files/${previewDocument.id}`}
              >
                Download file
              </a>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
