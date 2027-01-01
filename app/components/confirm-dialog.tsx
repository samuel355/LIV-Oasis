"use client";

import { useEffect, useState } from "react";

export default function ConfirmDialog({
  open,
  title,
  message,
  onCancel,
  onConfirm,
  confirmLabel = "Delete permanently",
  busy = false,
  warning,
}: {
  open: boolean;
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
  confirmLabel?: string;
  busy?: boolean;
  warning?: string;
}) {
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!open) setSubmitting(false);
  }, [open]);
  if (!open) return null;
  const isBusy = busy || submitting;
  async function confirm() {
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="resident-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="resident-assignment-modal delete-confirmation-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <div className="resident-modal-head">
          <div>
            <span className="eyebrow">Please confirm</span>
            <h3 id="confirm-dialog-title">{title}</h3>
          </div>
          <button
            className="icon-close"
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close confirmation"
          >
            ×
          </button>
        </div>
        <div className="delete-confirmation-body">
          <div className="delete-warning-icon">!</div>
          <div>
            {warning && <p className="delete-warning-copy">{warning}</p>}
            <p>{message}</p>
            <p className="muted-copy">This action cannot be undone.</p>
          </div>
        </div>
        <div className="form-actions confirmation-actions">
          <button
            type="button"
            className="modal-cancel-button"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="primary-button danger-button"
            onClick={() => void confirm()}
            disabled={isBusy}
          >
            {isBusy ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
