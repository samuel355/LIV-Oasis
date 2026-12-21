"use client";

import { FormEvent, useState } from "react";

type Profile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
};

export default function ProfileForm({ profile }: { profile: Profile }) {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to update profile");
    else setMessage("Profile updated successfully.");
    setSaving(false);
  }

  return (
    <form className="resident-form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          First name
          <input name="firstName" defaultValue={profile.firstName} required />
        </label>
        <label>
          Last name
          <input name="lastName" defaultValue={profile.lastName} required />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            defaultValue={profile.email}
            required
          />
        </label>
        <label>
          Phone
          <input
            name="phone"
            type="tel"
            inputMode="tel"
            pattern="[0-9+(). -]+"
            minLength={10}
            onChange={(event) => {
              event.currentTarget.value = event.currentTarget.value.replace(
                /[^0-9+().\s-]/g,
                "",
              );
            }}
            defaultValue={profile.phone}
          />
        </label>
        <label className="full-span">
          Address
          <textarea name="address" rows={2} defaultValue={profile.address} />
        </label>
      </div>
      {error && <div className="form-error">{error}</div>}
      {message && <div className="form-success">{message}</div>}
      <div className="form-actions">
        <button className="primary-button" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </div>
    </form>
  );
}
