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
            <a
              className="document-row"
              href={`/api/files/${document.id}`}
              key={document.id}
            >
              <span>{document.file_name}</span>
              <small>
                {document.category.replaceAll("_", " ")}
                {document.expires_on
                  ? ` · Expires ${new Date(`${document.expires_on}T00:00:00`).toLocaleDateString()}`
                  : ""}{" "}
                · {Math.ceil(document.size_bytes / 1024)} KB · Download
              </small>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
