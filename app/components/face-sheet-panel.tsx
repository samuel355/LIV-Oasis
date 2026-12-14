"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import ActionToast from "@/app/components/action-toast";

export type FaceSheetResident = {
  id: string;
  full_name: string;
  resident_number: string;
  date_of_birth: string | null;
  gender: string | null;
  admission_date: string | null;
  allergies: string | null;
  dietary_requirements: string | null;
  mobility_requirements: string | null;
  communication_preferences: string | null;
  support_needs: string | null;
  photograph_url: string | null;
  pronouns: string | null;
  car_seat_type: string | null;
  medications_summary: string | null;
  pharmacy_name: string | null;
  pharmacy_contact: string | null;
  meal_plan: string | null;
  sleeping_habits: string | null;
  toileting_support: string | null;
  school_name: string | null;
  school_grade: string | null;
};

const fields = [
  ["car_seat_type", "Car seat / transportation", "text"],
  ["medications_summary", "Medications and administration", "textarea"],
  ["pharmacy_name", "Pharmacy name", "text"],
  ["pharmacy_contact", "Pharmacy contact", "text"],
  ["dietary_requirements", "Dietary restrictions and allergies", "textarea"],
  ["meal_plan", "Meal plan and food provider", "textarea"],
  ["sleeping_habits", "Sleeping habits and routine", "textarea"],
  ["toileting_support", "Toileting support", "textarea"],
  ["school_name", "School name", "text"],
  ["school_grade", "Grade / program", "text"],
  ["support_needs", "Support needs and medical information", "textarea"],
  ["communication_preferences", "Communication preferences", "textarea"],
  ["mobility_requirements", "Mobility requirements", "textarea"],
] as const;

export default function FaceSheetPanel({
  resident,
  canEdit,
  canPrint,
}: {
  resident: FaceSheetResident;
  canEdit: boolean;
  canPrint: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/residents", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...values,
        id: resident.id,
        residentNumber: resident.resident_number,
        fullName: resident.full_name,
      }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok)
      setFeedback({
        message: result.error ?? "Unable to save face sheet",
        tone: "error",
      });
    else {
      setEditing(false);
      setFeedback({
        message: "Face sheet updated successfully.",
        tone: "success",
      });
      router.refresh();
    }
    setSaving(false);
  }

  const value = (key: string) =>
    resident[key as keyof FaceSheetResident] || "Not recorded";

  return (
    <div className="resident-modal-body face-sheet-panel">
      {feedback && (
        <ActionToast message={feedback.message} tone={feedback.tone} />
      )}
      <div className="resident-notes-toolbar no-print">
        <div>
          <span className="eyebrow">Quick-reference care document</span>
          <h4>{resident.full_name}'s face sheet</h4>
          <p className="page-intro">
            Essential information for staff, appointments, handovers, and urgent
            support.
          </p>
        </div>
        <div className="face-sheet-actions">
          {canPrint && (
            <button
              className="subtle-button"
              type="button"
              onClick={() => window.print()}
            >
              Print face sheet
            </button>
          )}
          {canEdit && (
            <button
              className="primary-button"
              type="button"
              onClick={() => setEditing((current) => !current)}
            >
              {editing ? "Close editor" : "Edit face sheet"}
            </button>
          )}
        </div>
      </div>
      <div className="face-sheet-identity">
        <div className="face-sheet-photo">
          {resident.photograph_url ? (
            <img src={resident.photograph_url} alt="" />
          ) : (
            <span>
              {resident.full_name
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
          )}
        </div>
        <div>
          <span className="eyebrow">Resident</span>
          <h3>{resident.full_name}</h3>
          <p>
            {resident.resident_number} ·{" "}
            {resident.pronouns || "Pronouns not recorded"} ·{" "}
            {resident.gender || "Gender not recorded"}
          </p>
        </div>
        <div className="face-sheet-meta">
          <span>
            <b>Date of birth</b>
            {resident.date_of_birth
              ? resident.date_of_birth.slice(0, 10)
              : "Not recorded"}
          </span>
          <span>
            <b>Admission date</b>
            {resident.admission_date
              ? resident.admission_date.slice(0, 10)
              : "Not recorded"}
          </span>
        </div>
      </div>
      {editing ? (
        <form className="resident-form" onSubmit={save}>
          <div className="form-grid">
            <label>
              Pronouns
              <input
                name="pronouns"
                defaultValue={resident.pronouns ?? ""}
                placeholder="e.g. she/her"
              />
            </label>
            {fields.map(([name, label, type]) => (
              <label
                key={name}
                className={type === "textarea" ? "full-span" : ""}
              >
                {label}
                {type === "textarea" ? (
                  <textarea
                    name={name}
                    rows={2}
                    defaultValue={resident[name] ?? ""}
                  />
                ) : (
                  <input name={name} defaultValue={resident[name] ?? ""} />
                )}
              </label>
            ))}
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="modal-cancel-button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
            <button className="primary-button" disabled={saving}>
              {saving ? "Saving..." : "Save face sheet"}
            </button>
          </div>
        </form>
      ) : (
        <div className="face-sheet-grid">
          {fields.map(([name, label]) => (
            <div className="face-sheet-item" key={name}>
              <b>{label}</b>
              <span>{value(name)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
