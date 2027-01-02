"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import SearchableSelect from "@/app/components/searchable-select";
import RichTextEditor from "@/app/components/rich-text-editor";
import DatePicker from "@/app/components/date-picker";

type Resident = { id: string; resident_number: string; full_name: string };

export default function CareLogWorkspace({
  residents,
  initialResidentId = "",
}: {
  residents: Resident[];
  initialResidentId?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setSaving(true);
    const values = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("/api/care-logs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    const result = (await response.json()) as { error?: string; id?: string };
    if (!response.ok) setError(result.error ?? "Unable to save care log");
    else {
      form.reset();
      setFormKey((current) => current + 1);
      if (result.id) {
        router.push(
          `/resident-notes?createdNoteId=${encodeURIComponent(result.id)}`,
        );
      } else {
        router.refresh();
      }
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
        <nav className="nav-list" aria-label="Primary navigation">
          <a className="nav-item" href="/">
            Overview <span>⌂</span>
          </a>
          <a className="nav-item" href="/residents">
            Residents <span>◉</span>
          </a>
          <a className="nav-item active" href="/care-logs">
            Resident notes <span>✦</span>
          </a>
          <a className="nav-item" href="/medications">
            Medication <span>✚</span>
          </a>
          <a className="nav-item" href="/incidents">
            Incidents <span>!</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Resident care</span>
            <h1>Add resident note</h1>
          </div>
          <a className="text-button" href="/resident-notes">
            ← Back to resident notes
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Documentation</span>
              <h2>New resident note</h2>
            </div>
          </div>
          <form key={formKey} className="panel resident-form" onSubmit={submit}>
            <div className="form-grid">
              <label>
                Resident
                <SearchableSelect
                  name="residentId"
                  required
                  defaultValue={initialResidentId}
                  placeholder="Search residents"
                  options={residents.map((resident) => ({
                    value: resident.id,
                    label: `${resident.full_name} · ${resident.resident_number}`,
                  }))}
                />
              </label>
              <label>
                Shift
                <select name="shift" defaultValue="morning">
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="night">Night</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label>
                Date
                <DatePicker
                  name="entryDate"
                  required
                  ariaLabel="Choose care log date"
                />
              </label>
              <label>
                Time
                <input name="entryTime" type="time" />
              </label>
              <RichTextEditor name="additionalNotes" label="Observations" />
              <label>
                General presentation
                <textarea
                  name="generalPresentation"
                  rows={2}
                  placeholder="Objective presentation..."
                />
              </label>
              <label>
                Mood and emotional well-being
                <textarea
                  name="mood"
                  rows={2}
                  placeholder="Mood and engagement..."
                />
              </label>
              <label>
                Physical well-being
                <textarea name="physicalWellbeing" rows={2} />
              </label>
              <label>
                Personal hygiene
                <textarea name="personalHygiene" rows={2} />
              </label>
              <label>
                Meals and nutrition
                <textarea name="mealsNutrition" rows={2} />
              </label>
              <label>
                Fluid intake
                <textarea name="fluidIntake" rows={2} />
              </label>
              <label>
                Activities
                <textarea name="activities" rows={2} />
              </label>
              <label>
                Support provided
                <textarea name="supportProvided" rows={2} />
              </label>
              <label className="full-span">
                Outcome of support
                <textarea name="supportOutcome" rows={2} />
              </label>
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="form-actions">
              <button
                className="subtle-button"
                type="submit"
                name="status"
                value="draft"
                disabled={saving}
              >
                Save draft
              </button>
              <button
                className="primary-button"
                type="submit"
                name="status"
                value="submitted"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save resident note"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
