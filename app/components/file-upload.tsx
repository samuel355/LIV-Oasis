"use client";

import { ChangeEvent, useState } from "react";

const MAX_FILE_SIZE = 250 * 1024 * 1024;

export default function FileUpload({ entityType, entityId }: { entityType: string; entityId: string }) {
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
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
        body: JSON.stringify({ entityType, entityId, fileName: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size })
      });
      const result = (await presign.json()) as { documentId?: string; uploadUrl?: string; error?: string };
      if (!presign.ok || !result.documentId || !result.uploadUrl) throw new Error(result.error ?? "Unable to prepare upload");
      await new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("PUT", result.uploadUrl as string);
        request.setRequestHeader("content-type", file.type || "application/octet-stream");
        request.upload.onprogress = (progressEvent) => {
          if (progressEvent.lengthComputable) setProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        };
        request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("Storage upload failed"));
        request.onerror = () => reject(new Error("Storage upload failed"));
        request.send(file);
      });
      await fetch(`/api/files/${result.documentId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "uploaded" }) });
      setProgress(100);
      setMessage(`${file.name} uploaded successfully.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return <div className="file-upload"><label className="file-drop"><span className="file-icon">↥</span><span><strong>{uploading ? `Uploading securely · ${progress}%` : "Attach a document or photo"}</strong><small>PDF, image, or office file · maximum 250 MB</small></span><input type="file" onChange={upload} disabled={uploading} /></label>{uploading && <div className="upload-progress"><span style={{ width: `${progress}%` }} /></div>}{message && <span className="file-message">{message}</span>}</div>;
}
