"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import ConfirmDialog from "@/app/components/confirm-dialog";
import DatePicker from "@/app/components/date-picker";

type Assessment = Record<string, string | null> & { id: string };

export default function AssessmentPanel({
  residentId,
  residentName,
  initialAssessments,
  canEdit,
  canDelete,
  canPrint,
}: {
  residentId: string;
  residentName: string;
  initialAssessments: Assessment[];
  canEdit: boolean;
  canDelete: boolean;
  canPrint: boolean;
}) {
  const router = useRouter();
  const [assessments, setAssessments] = useState(initialAssessments);
  const [editing, setEditing] = useState<Assessment | null>(null);
  const [confirmId, setConfirmId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/assessments", {
      method: editing?.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        editing?.id ? { ...values, id: editing.id } : { ...values, residentId },
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save assessment");
    else {
      setEditing(null);
      router.refresh();
    }
    setSaving(false);
  }

  async function remove(id: string) {
    const response = await fetch(
      `/api/assessments?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setAssessments((current) => current.filter((item) => item.id !== id));
      router.refresh();
    }
    setConfirmId("");
  }

  return (
    <div className="resident-modal-body assessment-panel">
      <div className="resident-notes-toolbar">
        <div>
          <span className="eyebrow">Resident assessment sheet</span>
          <h4>{residentName}'s assessments</h4>
          <p className="page-intro">
            Capture a structured review over a week, month, or custom period.
          </p>
        </div>
        <div className="assessment-toolbar no-print">
          {canPrint && (
            <button className="subtle-button" onClick={() => window.print()}>
              Print assessments
            </button>
          )}
          {canEdit && (
            <button
              className="primary-button"
              onClick={() => setEditing({ id: "" })}
            >
              + New assessment
            </button>
          )}
        </div>
      </div>
      {assessments.length ? (
        <div className="assessment-list">
          {assessments.map((assessment) => (
            <article className="assessment-card" key={assessment.id}>
              <div className="assessment-card-head">
                <div>
                  <strong>{assessment.title}</strong>
                  <span>
                    {assessment.assessment_type?.replaceAll("_", " ")} ·{" "}
                    {assessment.period_type} review
                  </span>
                </div>
                <span>
                  <ClientDate value={assessment.period_start} mode="date" /> –{" "}
                  <ClientDate value={assessment.period_end} mode="date" />
                </span>
              </div>
              <div className="assessment-summary">
                <p>
                  {assessment.overall_summary || "No overall summary recorded."}
                </p>
                <div className="assessment-metrics">
                  <span>
                    <b>Strengths</b>
                    {assessment.strengths || "Not recorded"}
                  </span>
                  <span>
                    <b>Progress</b>
                    {assessment.progress_toward_goals || "Not recorded"}
                  </span>
                  <span>
                    <b>Recommendations</b>
                    {assessment.recommendations || "Not recorded"}
                  </span>
                </div>
              </div>
              <div className="assessment-actions no-print">
                {canEdit && (
                  <button
                    className="text-button"
                    onClick={() => setEditing(assessment)}
                  >
                    Edit
                  </button>
                )}
                {canDelete && (
                  <button
                    className="text-button danger-text"
                    onClick={() => setConfirmId(assessment.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state compact">No assessments recorded yet.</div>
      )}
      {editing && (
        <div className="resident-modal-overlay" role="presentation">
          <section
            className="resident-assignment-modal add-resident-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">Structured resident review</span>
                <h3>{editing.id ? "Edit assessment" : "New assessment"}</h3>
              </div>
              <button
                className="icon-close"
                type="button"
                onClick={() => setEditing(null)}
              >
                ×
              </button>
            </div>
            <form className="resident-form" onSubmit={submit}>
              <div className="form-grid">
                <label>
                  Assessment title
                  <input
                    name="title"
                    required
                    defaultValue={editing.title ?? ""}
                    placeholder="e.g. Monthly wellbeing review"
                  />
                </label>
                <label>
                  Assessment type
                  <select
                    name="assessmentType"
                    defaultValue={editing.assessment_type ?? "comprehensive"}
                  >
                    <option value="comprehensive">Comprehensive review</option>
                    <option value="health">Health and wellbeing</option>
                    <option value="support">Support needs review</option>
                    <option value="behaviour">
                      Behaviour and emotional wellbeing
                    </option>
                    <option value="goal">Goal progress review</option>
                  </select>
                </label>
                <label>
                  Review period
                  <select
                    name="periodType"
                    defaultValue={editing.period_type ?? "month"}
                  >
                    <option value="week">Weekly</option>
                    <option value="month">Monthly</option>
                    <option value="custom">Custom</option>
                  </select>
                </label>
                <label>
                  Period start
                  <DatePicker
                    name="periodStart"
                    required
                    defaultValue={
                      editing.period_start?.slice(0, 10) ??
                      new Date().toISOString().slice(0, 10)
                    }
                    ariaLabel="Choose period start date"
                  />
                </label>
                <label>
                  Period end
                  <DatePicker
                    name="periodEnd"
                    required
                    defaultValue={
                      editing.period_end?.slice(0, 10) ??
                      new Date().toISOString().slice(0, 10)
                    }
                    ariaLabel="Choose period end date"
                  />
                </label>
                <label>
                  Next review date
                  <DatePicker
                    name="nextReviewDate"
                    defaultValue={editing.next_review_date?.slice(0, 10) ?? ""}
                    ariaLabel="Choose next review date"
                  />
                </label>
                <label className="full-span">
                  Overall summary
                  <textarea
                    name="overallSummary"
                    rows={3}
                    defaultValue={editing.overall_summary ?? ""}
                  />
                </label>
                <label className="full-span">
                  Strengths and interests
                  <textarea
                    name="strengths"
                    rows={2}
                    defaultValue={editing.strengths ?? ""}
                  />
                </label>
                <label className="full-span">
                  Health and wellbeing
                  <textarea
                    name="healthWellbeing"
                    rows={2}
                    defaultValue={editing.health_wellbeing ?? ""}
                  />
                </label>
                <label className="full-span">
                  Daily living and independence
                  <textarea
                    name="dailyLiving"
                    rows={2}
                    defaultValue={editing.daily_living ?? ""}
                  />
                </label>
                <label className="full-span">
                  Communication and relationships
                  <textarea
                    name="communication"
                    rows={2}
                    defaultValue={editing.communication ?? ""}
                  />
                </label>
                <label className="full-span">
                  Behaviour and emotional wellbeing
                  <textarea
                    name="behaviourEmotional"
                    rows={2}
                    defaultValue={editing.behaviour_emotional ?? ""}
                  />
                </label>
                <label className="full-span">
                  Safety and risk considerations
                  <textarea
                    name="safetyRisks"
                    rows={2}
                    defaultValue={editing.safety_risks ?? ""}
                  />
                </label>
                <label className="full-span">
                  Community participation
                  <textarea
                    name="communityParticipation"
                    rows={2}
                    defaultValue={editing.community_participation ?? ""}
                  />
                </label>
                <label className="full-span">
                  Progress toward goals
                  <textarea
                    name="progressTowardGoals"
                    rows={2}
                    defaultValue={editing.progress_toward_goals ?? ""}
                  />
                </label>
                <label className="full-span">
                  Recommendations and next steps
                  <textarea
                    name="recommendations"
                    rows={2}
                    defaultValue={editing.recommendations ?? ""}
                  />
                </label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="form-actions">
                <button
                  type="button"
                  className="modal-cancel-button"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : "Save assessment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmId)}
        title="Delete assessment?"
        message="This resident assessment will be permanently deleted."
        onCancel={() => setConfirmId("")}
        onConfirm={() => remove(confirmId)}
      />
    </div>
  );
}
