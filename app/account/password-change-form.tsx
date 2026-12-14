"use client";

import { FormEvent, useState } from "react";
import PasswordInput from "@/app/components/password-input";

export default function PasswordChangeForm() {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to change password");
    else {
      setMessage("Password updated successfully.");
      event.currentTarget.reset();
    }
    setSaving(false);
  }
  return (
    <form className="security-form" onSubmit={submit}>
      <label>
        Current password
        <PasswordInput
          name="currentPassword"
          autoComplete="current-password"
          required
        />
      </label>
      <label>
        New password
        <PasswordInput
          name="newPassword"
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      {error && <div className="form-error">{error}</div>}
      {message && <div className="form-success">{message}</div>}
      <button className="primary-button" disabled={saving}>
        {saving ? "Updating..." : "Update password"}
      </button>
    </form>
  );
}
