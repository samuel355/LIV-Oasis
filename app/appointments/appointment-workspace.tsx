"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import SearchableSelect from "@/app/components/searchable-select";
import DateTimePicker from "@/app/components/date-time-picker";

export default function AppointmentWorkspace({
  residents,
  initialAppointments,
}: {
  residents: { id: string; resident_number: string; full_name: string }[];
  initialAppointments: Record<string, string>[];
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/appointments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save appointment");
    else {
      setShowForm(false);
      router.refresh();
    }
    setSaving(false);
  }
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">O</div>
          <div>
            <strong>OASIS</strong>
            <span>Oasis Care Services</span>
          </div>
        </div>
        <nav className="nav-list">
          <a className="nav-item" href="/">
            Overview <span>⌂</span>
          </a>
          <a className="nav-item" href="/residents">
            Residents <span>◉</span>
          </a>
          <a className="nav-item active" href="/appointments">
            Appointments <span>◷</span>
          </a>
          <a className="nav-item" href="/behaviour">
            Behaviour <span>◌</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Health coordination</span>
            <h1>Appointments</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Upcoming care</span>
              <h2>Appointment calendar</h2>
            </div>
            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
            >
              + Schedule appointment
            </button>
          </div>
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
                aria-labelledby="schedule-appointment-title"
              >
                <div className="resident-modal-head">
                  <div>
                    <span className="eyebrow">New appointment</span>
                    <h3 id="schedule-appointment-title">Schedule care</h3>
                  </div>
                  <button
                    type="button"
                    className="icon-close"
                    aria-label="Close appointment dialog"
                    onClick={() => setShowForm(false)}
                  >
                    ×
                  </button>
                </div>
                <form className="resident-form" onSubmit={submit}>
                  <div className="form-grid">
                    <label>
                      Resident
                      <SearchableSelect
                        name="residentId"
                        required
                        placeholder="Search residents"
                        options={residents.map((resident) => ({
                          value: resident.id,
                          label: `${resident.full_name} · ${resident.resident_number}`,
                        }))}
                      />
                    </label>
                    <label>
                      Appointment type
                      <select name="appointmentType" defaultValue="medical">
                        <option>medical</option>
                        <option>dental</option>
                        <option>counselling</option>
                        <option>hospital visit</option>
                        <option>other</option>
                      </select>
                    </label>
                    <label>
                      Date and time
                      <DateTimePicker
                        name="appointmentAt"
                        required
                        ariaLabel="Choose appointment date"
                      />
                    </label>
                    <label>
                      Healthcare provider
                      <input name="providerName" required />
                    </label>
                    <label>
                      Location
                      <input name="location" />
                    </label>
                    <label>
                      Follow-up required
                      <select name="followUpRequired" defaultValue="false">
                        <option value="false">No</option>
                        <option value="true">Yes</option>
                      </select>
                    </label>
                    <label className="full-span">
                      Notes
                      <textarea name="notes" rows={3} />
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
                      {saving ? "Saving..." : "Schedule appointment"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Appointments</span>
                <h3>Scheduled care</h3>
              </div>
              <span className="status-pill ok">Live calendar</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date and time</th>
                    <th>Resident</th>
                    <th>Type</th>
                    <th>Provider</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {initialAppointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>
                        <strong>
                          <ClientDate value={appointment.appointment_at} />
                        </strong>
                        <span className="table-sub">
                          {appointment.location || "Location pending"}
                        </span>
                      </td>
                      <td>{appointment.resident_name}</td>
                      <td>{appointment.appointment_type}</td>
                      <td>{appointment.provider_name}</td>
                      <td>
                        <span className="status-pill ok">
                          {appointment.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
