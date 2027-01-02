"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import DatePicker from "@/app/components/date-picker";

type Option = {
  id: string;
  full_name: string;
  resident_number?: string;
  email?: string;
};
type Assignment = {
  id: string;
  start_date: string;
  resident_name: string;
  resident_number: string;
  staff_name: string;
};
type Handover = {
  id: string;
  shift_date: string;
  shift_type: string;
  residents_attention: string;
  health_concerns: string;
  medication_concerns: string;
  outstanding_tasks: string;
  status: string;
  outgoing_staff: string;
  incoming_staff: string | null;
};

function canadaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default function StaffShiftWorkspace({
  residents,
  staff,
  assignments,
  handovers,
  canAssign,
  canManageHandovers,
  canExport,
}: {
  residents: Option[];
  staff: Option[];
  assignments: Assignment[];
  handovers: Handover[];
  canAssign: boolean;
  canManageHandovers: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"assignments" | "handovers">("assignments");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submitAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/assignments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to assign resident");
    else router.refresh();
    setSaving(false);
  }
  async function submitHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/handovers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save handover");
    else router.refresh();
    setSaving(false);
  }
  async function acknowledgeHandover(id: string) {
    setSaving(true);
    setError("");
    const response = await fetch("/api/handovers", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok)
      setError(result.error ?? "Unable to acknowledge handover");
    else router.refresh();
    setSaving(false);
  }
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">L</div>
          <div>
            <strong>LIV</strong>
            <span>Oasis</span>
          </div>
        </div>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Team coordination</span>
            <h1>Staff & shifts</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Continuity of care</span>
              <h2>Assignments and handovers</h2>
            </div>
          </div>
          <div className="segmented-control">
            <button
              className={tab === "assignments" ? "selected" : ""}
              onClick={() => setTab("assignments")}
            >
              Resident assignments
            </button>
            <button
              className={tab === "handovers" ? "selected" : ""}
              onClick={() => setTab("handovers")}
            >
              Shift handovers
            </button>
          </div>
          {tab === "assignments" && (
            <>
              <div className="panel callout-panel">
                <div>
                  <span className="eyebrow">Manager action</span>
                  <h3>Assign residents to staff</h3>
                  <p>
                    Administrators assign each resident to the staff members
                    responsible for their care.
                  </p>
                </div>
                {canAssign ? (
                  <form className="resident-form compact-form" onSubmit={submitAssignment}>
                    <div className="form-grid">
                      <label>
                        Resident
                        <select name="residentId" required defaultValue="">
                          <option value="" disabled>
                            Select resident
                          </option>
                          {residents.map((resident) => (
                            <option value={resident.id} key={resident.id}>
                              {resident.full_name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Staff member
                        <select name="staffUserId" required defaultValue="">
                          <option value="" disabled>
                            Select staff member
                          </option>
                          {staff.map((member) => (
                            <option value={member.id} key={member.id}>
                              {member.full_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <button className="primary-button" disabled={saving}>
                      {saving ? "Saving..." : "Assign"}
                    </button>
                  </form>
                ) : (
                  <span className="status-pill ok">View only</span>
                )}
              </div>
              {error && <div className="form-error">{error}</div>}
              <section className="panel table-panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Active coverage</span>
                    <h3>Resident assignments</h3>
                  </div>
                  <span className="status-pill ok">
                    {assignments.length} active
                  </span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Resident</th>
                        <th>Assigned staff</th>
                        <th>Start date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((assignment) => (
                        <tr key={assignment.id}>
                          <td>
                            <strong>{assignment.resident_name}</strong>
                            <span className="table-sub">
                              {assignment.resident_number}
                            </span>
                          </td>
                          <td>{assignment.staff_name}</td>
                          <td>
                            <ClientDate
                              value={assignment.start_date}
                              mode="date"
                            />
                          </td>
                          <td>
                            <span className="status-pill ok">Active</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
          {tab === "handovers" && (
            <>
              <form className="panel resident-form" onSubmit={submitHandover}>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Shift continuity</span>
                    <h3>Leave a handover note</h3>
                  </div>
                  <span className="status-pill ok">Visible to staff team</span>
                </div>
                <div className="form-grid">
                  <label>
                    Shift
                    <select name="shiftType" defaultValue="morning">
                      <option>morning</option>
                      <option>afternoon</option>
                      <option>night</option>
                      <option>custom</option>
                    </select>
                  </label>
                  <label>
                    Date
                    <DatePicker
                      name="shiftDate"
                      defaultValue={canadaDate()}
                      required
                      ariaLabel="Choose shift date"
                    />
                  </label>
                  <label>
                    Incoming staff
                    <select name="incomingStaffId" defaultValue="">
                      <option value="">Not specified</option>
                      {staff.map((member) => (
                        <option value={member.id} key={member.id}>
                          {member.full_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Residents needing attention
                    <textarea name="residentsAttention" rows={2} />
                  </label>
                  <label>
                    Health concerns
                    <textarea name="healthConcerns" rows={2} />
                  </label>
                  <label>
                    Medication concerns
                    <textarea name="medicationConcerns" rows={2} />
                  </label>
                  <label>
                    Outstanding tasks
                    <textarea name="outstandingTasks" rows={2} />
                  </label>
                  <label>
                    Appointments and follow-up
                    <textarea name="upcomingAppointments" rows={2} />
                  </label>
                  <label className="full-span">
                    General instructions
                    <textarea name="generalInstructions" rows={3} />
                  </label>
                </div>
                {error && <div className="form-error">{error}</div>}
                <div className="form-actions">
                  <button className="primary-button" disabled={saving}>
                    {saving ? "Saving..." : "Publish handover"}
                  </button>
                </div>
              </form>
              <section className="panel table-panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Shift history</span>
                    <h3>Notes from staff</h3>
                  </div>
                  <span className="status-pill ok">Shared record</span>
                </div>
                <div className="handover-list">
                  {handovers.map((handover) => (
                    <article className="handover-card" key={handover.id}>
                      <div className="handover-meta">
                        <strong>
                          {handover.shift_type} shift ·{" "}
                          <ClientDate value={handover.shift_date} mode="date" />
                        </strong>
                        <span
                          className={`status-pill ${handover.status === "acknowledged" ? "ok" : "warn"}`}
                        >
                          {handover.status}
                        </span>
                      </div>
                      <span className="table-sub">
                        From {handover.outgoing_staff}
                        {handover.incoming_staff
                          ? ` to ${handover.incoming_staff}`
                          : ""}
                      </span>
                      <div className="handover-grid">
                        <div>
                          <b>Residents</b>
                          <span>
                            {handover.residents_attention ||
                              "No specific attention noted."}
                          </span>
                        </div>
                        <div>
                          <b>Health / medication</b>
                          <span>
                            {handover.health_concerns ||
                              handover.medication_concerns ||
                              "No concerns noted."}
                          </span>
                        </div>
                        <div>
                          <b>Outstanding tasks</b>
                          <span>
                            {handover.outstanding_tasks ||
                              "No outstanding tasks."}
                          </span>
                        </div>
                      </div>
                      <div className="handover-actions">
                        {canManageHandovers &&
                          handover.status !== "acknowledged" && (
                            <button
                              type="button"
                              className="subtle-button"
                              disabled={saving}
                              onClick={() =>
                                void acknowledgeHandover(handover.id)
                              }
                            >
                              Acknowledge
                            </button>
                          )}
                        {canExport && (
                          <a
                            className="text-button export-link"
                            href={`/api/exports/notes/${handover.id}`}
                          >
                            Download Word note ↗
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
