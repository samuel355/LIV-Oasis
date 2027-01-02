"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import SearchableSelect from "@/app/components/searchable-select";
import ConfirmDialog from "@/app/components/confirm-dialog";
import DatePicker from "@/app/components/date-picker";
import MonthPicker from "@/app/components/month-picker";

type Report = Record<string, string | null>;

export default function ProgressReportsWorkspace({
  residents,
  initialReports,
  canManage,
}: {
  residents: { id: string; resident_number: string; full_name: string }[];
  initialReports: Report[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [reports, setReports] = useState(initialReports);
  const [editing, setEditing] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/progress-reports", {
      method: editing?.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        editing?.id ? { ...values, id: editing.id } : values,
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save report");
    else {
      setEditing(null);
      router.refresh();
    }
    setSaving(false);
  }
  async function remove(id: string) {
    await fetch(`/api/progress-reports?id=${id}`, { method: "DELETE" });
    setReports(reports.filter((report) => report.id !== id));
    router.refresh();
  }
  const value = (key: string) => editing?.[key] ?? "";
  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Resident care documentation</span>
            <h1>Progress Reports &amp; Assessments</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <section className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Monthly documentation</span>
              <h2>Progress reports & assessments</h2>
              <p className="page-intro">
                Create a separate monthly report for progress, outcomes,
                assessments, and next steps.
              </p>
            </div>
            {canManage && (
              <button className="primary-button" onClick={() => setEditing({})}>
                + New monthly report
              </button>
            )}
          </div>
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Resident records</span>
                <h3>Saved reports</h3>
              </div>
              <span className="status-pill ok">{reports.length} reports</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Resident</th>
                    <th>Report</th>
                    <th>Status</th>
                    <th>Author</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={String(report.id)}>
                      <td>
                        {" "}
                        <ClientDate
                          value={report.reporting_month}
                          mode="date"
                        />
                      </td>
                      <td>
                        <strong>{report.resident_name}</strong>
                        <span className="table-sub">
                          {report.resident_number}
                        </span>
                      </td>
                      <td>{report.title}</td>
                      <td>
                        <span className="status-pill ok">{report.status}</span>
                      </td>
                      <td>{report.author_name}</td>
                      <td>
                        <a
                          className="text-button"
                          href={`/api/exports/progress-reports/${String(report.id)}?format=pdf`}
                        >
                          PDF
                        </a>{" "}
                        <a
                          className="text-button"
                          href={`/api/exports/progress-reports/${String(report.id)}?format=docx`}
                        >
                          Word
                        </a>
                        {canManage && (
                          <>
                            <button
                              className="text-button"
                              onClick={() => setEditing(report)}
                            >
                              Edit
                            </button>
                            <button
                              className="text-button danger-text"
                              onClick={() =>
                                setConfirmDeleteId(String(report.id))
                              }
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {editing && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setEditing(null);
              }}
            >
              <section
                className="resident-assignment-modal add-resident-modal"
                role="dialog"
                aria-modal="true"
              >
                <div className="resident-modal-head">
                  <div>
                    <span className="eyebrow">Separate report document</span>
                    <h3>{editing.id ? "Edit report" : "New monthly report"}</h3>
                  </div>
                  <button
                    type="button"
                    className="icon-close"
                    onClick={() => setEditing(null)}
                  >
                    ×
                  </button>
                </div>
                <form className="resident-form" onSubmit={submit}>
                  <div className="form-grid">
                    {editing.id ? (
                      <input
                        type="hidden"
                        name="residentId"
                        value={value("resident_id") ?? ""}
                      />
                    ) : (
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
                    )}
                    <label>
                      Report month
                      <MonthPicker
                        name="reportingMonth"
                        required
                        defaultValue={
                          value("reporting_month")?.slice(0, 7) ??
                          new Date().toISOString().slice(0, 7)
                        }
                        ariaLabel="Choose report month"
                      />
                    </label>
                    <label>
                      Report type
                      <select
                        name="reportType"
                        defaultValue={
                          value("report_type") || "monthly_progress"
                        }
                      >
                        <option value="monthly_progress">
                          Monthly progress report
                        </option>
                        <option value="assessment">Assessment</option>
                        <option value="review">Care plan review</option>
                      </select>
                    </label>
                    <label>
                      Status
                      <select
                        name="status"
                        defaultValue={value("status") || "draft"}
                      >
                        <option value="draft">Draft</option>
                        <option value="final">Final</option>
                      </select>
                    </label>
                    <label className="full-span">
                      Title
                      <input
                        name="title"
                        required
                        defaultValue={value("title") ?? ""}
                        placeholder="e.g. December 2026 progress report"
                      />
                    </label>
                    <label className="full-span">
                      Summary
                      <textarea
                        name="summary"
                        rows={3}
                        defaultValue={value("summary") ?? ""}
                      />
                    </label>
                    <label className="full-span">
                      Progress and achievements
                      <textarea
                        name="progressAndAchievements"
                        rows={4}
                        defaultValue={value("progress_and_achievements") ?? ""}
                      />
                    </label>
                    <label className="full-span">
                      Assessment findings
                      <textarea
                        name="assessmentFindings"
                        rows={4}
                        defaultValue={value("assessment_findings") ?? ""}
                      />
                    </label>
                    <label className="full-span">
                      Goals and recommendations
                      <textarea
                        name="goalsAndRecommendations"
                        rows={4}
                        defaultValue={value("goals_and_recommendations") ?? ""}
                      />
                    </label>
                    <label>
                      Next review date
                      <DatePicker
                        name="nextReviewDate"
                        defaultValue={
                          value("next_review_date")?.slice(0, 10) ?? ""
                        }
                        ariaLabel="Choose next review date"
                      />
                    </label>
                  </div>
                  {error && <div className="form-error">{error}</div>}
                  <div className="form-actions">
                    <button
                      type="button"
                      className="subtle-button"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </button>
                    <button className="primary-button" disabled={saving}>
                      {saving ? "Saving..." : "Save report"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </section>
      </section>
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete report?"
        message="This report will be permanently deleted."
        onCancel={() => setConfirmDeleteId("")}
        onConfirm={async () => {
          const id = confirmDeleteId;
          await remove(id);
          setConfirmDeleteId("");
        }}
      />
    </main>
  );
}
