"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ClientDate from "@/app/components/client-date";
import FileUpload from "@/app/components/file-upload";
import RichTextEditor from "@/app/components/rich-text-editor";
import SearchableSelect from "@/app/components/searchable-select";
import AssessmentPanel from "@/app/components/assessment-panel";
import ConfirmDialog from "@/app/components/confirm-dialog";
import TableActionMenu from "@/app/components/table-action-menu";
import MedicationWorkspace, {
  Administration,
  Medication,
} from "@/app/medications/medication-workspace";

type Resident = {
  id: string;
  resident_number: string;
  full_name: string;
  date_of_birth: string | null;
  gender: string | null;
  admission_date: string | null;
  status: string;
  address: string | null;
  phone: string | null;
  emergency_contact: string | null;
  allergies: string | null;
  dietary_requirements: string | null;
  mobility_requirements: string | null;
  communication_preferences: string | null;
  support_needs: string | null;
  additional_notes: string | null;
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
  facility_id: string | null;
  facility_name: string | null;
  institution_id: string | null;
  institution_name: string | null;
  assigned_staff: { id: string; name: string }[];
  audit_entries: {
    id: string;
    action: string;
    actor: string;
    metadata: Record<string, string>;
    created_at: string;
  }[];
  notes_entries: {
    id: string;
    logged_at: string;
    shift: string;
    status: string;
    staff: string;
    note: string;
  }[];
  care_plans: {
    id: string;
    title: string;
    plan_type: string;
    status: string;
    effective_from: string;
    review_date: string | null;
    goals: string;
    support_strategies: string;
    risk_considerations: string;
    updated_at: string;
  }[];
  assessments: {
    id: string;
    period_type: string;
    period_start: string;
    period_end: string;
    assessment_type: string;
    title: string;
    overall_summary: string;
    strengths: string;
    health_wellbeing: string;
    daily_living: string;
    communication: string;
    behaviour_emotional: string;
    safety_risks: string;
    community_participation: string;
    progress_toward_goals: string;
    recommendations: string;
    next_review_date: string | null;
    creator_name: string | null;
  }[];
};
type StaffMember = { id: string; full_name: string };

function canadaDateTime() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    time: `${value("hour")}:${value("minute")}`,
  };
}

function combineEmergencyContact(name: FormDataEntryValue | null, phone: FormDataEntryValue | null) {
  return [String(name ?? "").trim(), String(phone ?? "").trim()]
    .filter(Boolean)
    .join(" — ");
}

function splitEmergencyContact(value: string | null) {
  const [name = "", phone = ""] = (value ?? "").split(" — ");
  return { name, phone };
}

function residentInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export default function ResidentWorkspace({
  initialResidents,
  staff,
  canManage,
  canDelete,
  canManageCarePlans,
  canAssign,
  canManageMedications,
  initialMedications,
  initialAdministrations,
  canPrintNotes,
  initialSelectedResidentId = "",
}: {
  initialResidents: Resident[];
  staff: StaffMember[];
  canManage: boolean;
  canDelete: boolean;
  canManageCarePlans: boolean;
  canAssign: boolean;
  canManageMedications: boolean;
  initialMedications: Medication[];
  initialAdministrations: Administration[];
  canPrintNotes: boolean;
  initialSelectedResidentId?: string;
}) {
  const router = useRouter();
  const [residents, setResidents] = useState(initialResidents);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedResidentId, setSelectedResidentId] = useState("");
  const [residentTab, setResidentTab] = useState<
    | "overview"
    | "mar"
    | "notes"
    | "care-plans"
    | "assessments"
    | "documents"
  >("overview");
  const [printingNotes, setPrintingNotes] = useState(false);
  const [assignResidentId, setAssignResidentId] = useState("");
  const [noteResidentId, setNoteResidentId] = useState("");
  const [createdNoteId, setCreatedNoteId] = useState("");
  const [deleteResident, setDeleteResident] = useState<Resident | null>(null);
  const [deletingResident, setDeletingResident] = useState(false);

  async function createCarePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedResident) return;
    setError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/care-plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, residentId: selectedResident.id }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to create care plan");
    else {
      event.currentTarget.reset();
      router.refresh();
    }
    setSaving(false);
  }

  useEffect(() => {
    function openResidentFromHash() {
      const residentId =
        new URLSearchParams(window.location.search).get("residentId") ||
        window.location.hash.slice(1) ||
        initialSelectedResidentId;
      if (
        !residentId ||
        !residents.some((resident) => resident.id === residentId)
      )
        return;
      setResidentTab("overview");
      setSelectedResidentId(residentId);
    }
    openResidentFromHash();
    window.addEventListener("hashchange", openResidentFromHash);
    return () => window.removeEventListener("hashchange", openResidentFromHash);
  }, [initialSelectedResidentId, residents]);

  const filteredResidents = useMemo(
    () =>
      residents.filter((resident) =>
        `${resident.full_name} ${resident.resident_number}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [residents, search],
  );

  const selectedResident = residents.find(
    (resident) => resident.id === selectedResidentId,
  );
  const selectedEmergencyContact = splitEmergencyContact(
    selectedResident?.emergency_contact ?? null,
  );

  function openResident(id: string) {
    setSelectedResidentId(id);
    router.push(`/residents?residentId=${encodeURIComponent(id)}`);
  }

  function closeResident() {
    setSelectedResidentId("");
    router.push("/residents");
  }

  async function updateResident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    values.gender =
      values.gender === "other" ? String(values.genderOther ?? "").trim() : values.gender;
    values.emergencyContact = combineEmergencyContact(
      values.emergencyContactName,
      values.emergencyContactPhone,
    );
    const response = await fetch("/api/residents", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, id: selectedResidentId }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to update resident");
    else {
      setSelectedResidentId("");
      router.refresh();
    }
    setSaving(false);
  }

  async function createResident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    values.gender =
      values.gender === "other" ? String(values.genderOther ?? "").trim() : values.gender;
    values.emergencyContact = combineEmergencyContact(
      values.emergencyContactName,
      values.emergencyContactPhone,
    );
    const response = await fetch("/api/residents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(result.error ?? "Unable to create resident");
      setSaving(false);
      return;
    }

    setShowForm(false);
    setSaving(false);
    router.refresh();
  }

  async function removeResident() {
    if (!deleteResident) return;
    setDeletingResident(true);
    setError("");
    const response = await fetch("/api/residents", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: deleteResident.id }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(result.error ?? "Unable to delete resident");
    } else {
      setResidents((current) =>
        current.filter((resident) => resident.id !== deleteResident.id),
      );
      setDeleteResident(null);
      if (selectedResidentId === deleteResident.id) setSelectedResidentId("");
      router.refresh();
    }
    setDeletingResident(false);
  }

  async function assignStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/assignments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, residentId: assignResidentId }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to assign resident");
    else {
      setAssignResidentId("");
      router.refresh();
    }
    setSaving(false);
  }

  async function createResidentNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/care-logs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    const result = (await response.json()) as { error?: string; id?: string };
    if (!response.ok) {
      setError(result.error ?? "Unable to save resident note");
    } else if (result.id) {
      setCreatedNoteId(result.id);
      router.refresh();
    } else {
      setError("Resident note was not created. Please try again.");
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
          <a className="nav-item active" href="/residents">
            Residents <span>◉</span>
          </a>
          <a className="nav-item" href="/resident-notes">
            Resident notes <span>✦</span>
          </a>
          <a className="nav-item" href="/medications">
            Medication <span>✚</span>
          </a>
          <a className="nav-item" href="/incidents">
            Incidents <span>!</span>
          </a>
          <a className="nav-item" href="/staff-shifts">
            Staff & shifts <span>♙</span>
          </a>
          <a className="nav-item" href="/reports">
            Reports <span>▤</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Resident management</span>
            <h1>Residents</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Care records</span>
              <h2>Resident directory</h2>
            </div>
            {canManage && (
              <button
                className="primary-button"
                onClick={() => setShowForm(true)}
              >
                + Add resident
              </button>
            )}
          </div>
          <div className="toolbar">
            <label className="search-field">
              ⌕
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or resident number"
              />
            </label>
            <span className="record-count">
              {filteredResidents.length} active records
            </span>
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
                aria-labelledby="add-resident-title"
              >
                <div className="resident-modal-head">
                  <div>
                    <span className="eyebrow">New record</span>
                    <h3 id="add-resident-title">Add resident</h3>
                  </div>
                  <button
                    type="button"
                    className="icon-close"
                    aria-label="Close add resident dialog"
                    onClick={() => setShowForm(false)}
                  >
                    ×
                  </button>
                </div>
                <form className="resident-form" onSubmit={createResident}>
                  <div className="form-grid">
                    <label>
                      Full name
                      <input name="fullName" required placeholder="Full name" />
                    </label>
                    <label>
                      Date of birth
                      <input name="dateOfBirth" type="date" />
                    </label>
                    <GenderField />
                    <label>
                      Admission date
                      <input name="admissionDate" type="date" />
                    </label>
                    <label>
                      Phone number
                      <input
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        pattern="[0-9+(). -]+"
                        minLength={10}
                        onChange={(event) => {
                          event.currentTarget.value =
                            event.currentTarget.value.replace(
                              /[^0-9+().\s-]/g,
                              "",
                            );
                        }}
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      Emergency contact name
                      <input
                        name="emergencyContactName"
                        placeholder="Full name"
                      />
                    </label>
                    <label>
                      Emergency contact phone
                      <input
                        name="emergencyContactPhone"
                        type="tel"
                        inputMode="tel"
                        placeholder="Phone number"
                      />
                    </label>
                    <label className="full-span">
                      Address
                      <textarea
                        name="address"
                        rows={2}
                        placeholder="Resident address"
                      />
                    </label>
                    <label>
                      Allergies
                      <input
                        name="allergies"
                        placeholder="None known or details"
                      />
                    </label>
                    <label>
                      Dietary requirements
                      <input
                        name="dietaryRequirements"
                        placeholder="Optional"
                      />
                    </label>
                    <label>
                      Mobility requirements
                      <input
                        name="mobilityRequirements"
                        placeholder="Optional"
                      />
                    </label>
                    <label className="full-span">
                      Individual support needs
                      <textarea name="supportNeeds" rows={2} />
                    </label>
                    <label className="full-span">
                      Additional notes
                      <textarea
                        name="additionalNotes"
                        rows={3}
                        placeholder="Any other important resident information"
                      />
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
                      {saving ? "Saving..." : "Save resident"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
          {assignResidentId && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget)
                  setAssignResidentId("");
              }}
            >
              <section
                className="resident-assignment-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="assign-staff-title"
              >
                <div className="resident-modal-head">
                  <div>
                    <span className="eyebrow">Resident coverage</span>
                    <h3 id="assign-staff-title">Assign Staff</h3>
                    <span className="resident-modal-number">
                      {
                        residents.find(
                          (resident) => resident.id === assignResidentId,
                        )?.full_name
                      }
                    </span>
                  </div>
                  <button
                    className="icon-close"
                    aria-label="Close assignment dialog"
                    onClick={() => setAssignResidentId("")}
                  >
                    ×
                  </button>
                </div>
                <form className="resident-form" onSubmit={assignStaff}>
                  <label>
                    Staff member
                    <SearchableSelect
                      name="staffUserId"
                      required
                      placeholder="Search staff"
                      options={staff.map((member) => ({
                        value: member.id,
                        label: member.full_name,
                      }))}
                    />
                  </label>
                  {error && <div className="form-error">{error}</div>}
                  <div className="form-actions">
                    <button
                      type="button"
                      className="subtle-button"
                      onClick={() => setAssignResidentId("")}
                    >
                      Cancel
                    </button>
                    <button className="primary-button" disabled={saving}>
                      {saving ? "Assigning..." : "Assign Staff"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
          {noteResidentId && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setNoteResidentId("");
                  setCreatedNoteId("");
                }
              }}
            >
              <section
                className="resident-assignment-modal add-resident-modal resident-note-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="add-resident-note-title"
              >
                <div className="resident-modal-head">
                  <div>
                    <span className="eyebrow">Resident care</span>
                    <h3 id="add-resident-note-title">Add resident note</h3>
                    <span className="resident-modal-number">
                      {
                        residents.find(
                          (resident) => resident.id === noteResidentId,
                        )?.full_name
                      }
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-close"
                    aria-label="Close add resident note dialog"
                    onClick={() => {
                      setNoteResidentId("");
                      setCreatedNoteId("");
                    }}
                  >
                    ×
                  </button>
                </div>
                {createdNoteId ? (
                  <div className="resident-note-attachment-step">
                    <div className="resident-note-success">
                      <span className="resident-note-success-icon">✓</span>
                      <div>
                        <strong>Resident note created</strong>
                        <p>
                          Attach the supporting Word or PDF document now, or
                          close this window and add it later.
                        </p>
                      </div>
                    </div>
                    <FileUpload
                      entityType="resident_note"
                      entityId={createdNoteId}
                    />
                    <div className="form-actions">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => {
                          setNoteResidentId("");
                          setCreatedNoteId("");
                        }}
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ) : (
                <form className="resident-form" onSubmit={createResidentNote}>
                  <input
                    type="hidden"
                    name="residentId"
                    value={noteResidentId}
                  />
                  <div className="form-grid">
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
                      Status
                      <select name="status" defaultValue="submitted">
                        <option value="submitted">Submitted</option>
                        <option value="draft">Draft</option>
                      </select>
                    </label>
                    <label>
                      Date
                      <input
                        name="entryDate"
                        type="date"
                        defaultValue={canadaDateTime().date}
                        required
                      />
                    </label>
                    <label>
                      Time
                      <input
                        name="entryTime"
                        type="time"
                        defaultValue={canadaDateTime().time}
                        required
                      />
                    </label>
                    <RichTextEditor
                      name="additionalNotes"
                      label="Observations"
                    />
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
                      type="button"
                      className="subtle-button"
                      onClick={() => {
                        setNoteResidentId("");
                        setCreatedNoteId("");
                      }}
                    >
                      Cancel
                    </button>
                    <button className="primary-button" disabled={saving}>
                      {saving ? "Saving..." : "Save resident note"}
                    </button>
                  </div>
                </form>
                )}
              </section>
            </div>
          )}
          {selectedResident && (
            <div
              className={`resident-modal-overlay resident-profile-overlay ${printingNotes ? "resident-notes-print-mode" : ""}`}
              role="presentation"
            >
              <section
                className="resident-modal resident-profile-page"
                role="dialog"
                aria-modal="true"
                aria-labelledby="resident-modal-title"
              >
                <div className="resident-modal-head">
                  <div className="resident-profile-hero">
                    <button
                      type="button"
                      className="profile-back-button no-print"
                      onClick={closeResident}
                    >
                      ← Back to residents
                    </button>
                    <div className="resident-profile-identity">
                      <div className="resident-profile-avatar" aria-hidden="true">
                        {residentInitials(selectedResident.full_name)}
                      </div>
                      <div>
                        <span className="eyebrow">Resident profile</span>
                        <h3 id="resident-modal-title">
                          {selectedResident.full_name}
                        </h3>
                        <div className="resident-profile-meta">
                          <span>{selectedResident.resident_number}</span>
                          <span className="status-pill ok">
                            {selectedResident.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    className="icon-close no-print"
                    aria-label="Close resident profile"
                    onClick={closeResident}
                  >
                    ×
                  </button>
                </div>
                <div className="resident-tabs no-print" role="tablist">
                  <button
                    className={residentTab === "overview" ? "selected" : ""}
                    onClick={() => setResidentTab("overview")}
                  >
                    Profile
                  </button>
                  <button
                    className={residentTab === "mar" ? "selected" : ""}
                    onClick={() => setResidentTab("mar")}
                  >
                    MAR
                  </button>
                  <button
                    className={residentTab === "notes" ? "selected" : ""}
                    onClick={() => setResidentTab("notes")}
                  >
                    Resident notes{" "}
                    <span>{selectedResident.notes_entries.length}</span>
                  </button>
                  <button
                    className={residentTab === "care-plans" ? "selected" : ""}
                    onClick={() => setResidentTab("care-plans")}
                  >
                    Care plans{" "}
                    <span>
                      {
                        selectedResident.care_plans.filter(
                          (plan) => plan.status === "active",
                        ).length
                      }
                    </span>
                  </button>
                  <button
                    className={residentTab === "assessments" ? "selected" : ""}
                    onClick={() => setResidentTab("assessments")}
                  >
                    Assessments{" "}
                    <span>{selectedResident.assessments.length}</span>
                  </button>
                  <button
                    className={residentTab === "documents" ? "selected" : ""}
                    onClick={() => setResidentTab("documents")}
                  >
                    Documents
                  </button>
                </div>
                {residentTab === "mar" ? (
                  <MedicationWorkspace
                    initialDate={new Date().toISOString()}
                    userFullName="LIV staff"
                    residents={[
                      {
                        id: selectedResident.id,
                        resident_number: selectedResident.resident_number,
                        full_name: selectedResident.full_name,
                      },
                    ]}
                    initialMedications={initialMedications}
                    initialAdministrations={initialAdministrations}
                    canManage={canManageMedications}
                    canAdminister={canManageMedications}
                    embeddedResidentId={selectedResident.id}
                  />
                ) : residentTab === "notes" ? (
                  <div className="resident-notes-panel">
                    <div className="resident-notes-toolbar no-print">
                      <div>
                        <span className="eyebrow">Resident journal</span>
                        <h4>{selectedResident.full_name}'s notes</h4>
                      </div>
                      {canPrintNotes && (
                        <button
                          className="primary-button"
                          onClick={() => {
                            setPrintingNotes(true);
                            window.setTimeout(() => {
                              window.print();
                              setPrintingNotes(false);
                            }, 80);
                          }}
                        >
                          Print notes
                        </button>
                      )}
                    </div>
                    <NotesTimeline entries={selectedResident.notes_entries} />
                  </div>
                ) : residentTab === "care-plans" ? (
                  <div className="resident-modal-body">
                    <div className="resident-notes-toolbar">
                      <div>
                        <span className="eyebrow">
                          Structured support planning
                        </span>
                        <h4>{selectedResident.full_name}'s care plans</h4>
                        <p className="page-intro">
                          Keep goals, support strategies, risks, and review
                          dates current.
                        </p>
                      </div>
                    </div>
                    {selectedResident.care_plans.length ? (
                      <div className="care-plan-list">
                        {selectedResident.care_plans.map((plan) => (
                          <article className="care-plan-card" key={plan.id}>
                            <div className="care-plan-card-head">
                              <div>
                                <strong>{plan.title}</strong>
                                <span>
                                  {plan.plan_type.replaceAll("_", " ")} ·{" "}
                                  {plan.status}
                                </span>
                              </div>
                              {plan.review_date && (
                                <span
                                  className={
                                    new Date(plan.review_date) < new Date() &&
                                    plan.status === "active"
                                      ? "status-pill warning"
                                      : "status-pill ok"
                                  }
                                >
                                  Review{" "}
                                  <ClientDate
                                    value={plan.review_date}
                                    mode="date"
                                  />
                                </span>
                              )}
                            </div>
                            <div className="care-plan-copy">
                              <p>
                                <b>Goals</b>
                                {plan.goals || "Not recorded"}
                              </p>
                              <p>
                                <b>Support strategies</b>
                                {plan.support_strategies || "Not recorded"}
                              </p>
                              {plan.risk_considerations && (
                                <p>
                                  <b>Risk considerations</b>
                                  {plan.risk_considerations}
                                </p>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="empty-state compact">
                        No care plans recorded yet.
                      </div>
                    )}
                    {canManageCarePlans && (
                      <form
                        className="resident-form care-plan-form"
                        onSubmit={createCarePlan}
                      >
                        <h4>Add care plan</h4>
                        <div className="form-grid">
                          <label>
                            Title
                            <input
                              name="title"
                              placeholder="e.g. Personal support plan"
                              required
                            />
                          </label>
                          <label>
                            Plan type
                            <select name="planType" defaultValue="support">
                              <option value="support">Support</option>
                              <option value="health">Health</option>
                              <option value="behaviour">Behaviour</option>
                              <option value="communication">
                                Communication
                              </option>
                              <option value="daily_living">Daily living</option>
                            </select>
                          </label>
                          <label>
                            Effective from
                            <input
                              name="effectiveFrom"
                              type="date"
                              required
                              defaultValue={new Date()
                                .toISOString()
                                .slice(0, 10)}
                            />
                          </label>
                          <label>
                            Review date
                            <input name="reviewDate" type="date" />
                          </label>
                          <label className="full-span">
                            Goals
                            <textarea name="goals" rows={3} />
                          </label>
                          <label className="full-span">
                            Support strategies
                            <textarea name="supportStrategies" rows={3} />
                          </label>
                          <label className="full-span">
                            Risk considerations
                            <textarea name="riskConsiderations" rows={2} />
                          </label>
                        </div>
                        {error && <div className="form-error">{error}</div>}
                        <div className="form-actions">
                          <button className="primary-button" disabled={saving}>
                            {saving ? "Saving..." : "Save care plan"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : residentTab === "assessments" ? (
                  <AssessmentPanel
                    residentId={selectedResident.id}
                    residentName={selectedResident.full_name}
                    initialAssessments={selectedResident.assessments}
                    canEdit={canManage}
                    canDelete={canPrintNotes}
                    canPrint={canPrintNotes}
                  />
                ) : residentTab === "documents" ? (
                  <div className="resident-modal-body">
                    <div className="resident-notes-toolbar">
                      <div>
                        <span className="eyebrow">Secure file storage</span>
                        <h4>{selectedResident.full_name}'s documents</h4>
                        <p className="page-intro">
                          Attach photos, care documents, and supporting records
                          to this resident profile.
                        </p>
                      </div>
                    </div>
                    <FileUpload
                      entityType="resident"
                      entityId={selectedResident.id}
                    />
                  </div>
                ) : (
                  <div className="resident-modal-body">
                    <div className="resident-detail-grid">
                      <div>
                        <b>Assigned staff</b>
                        <span>
                          {selectedResident.assigned_staff.length
                            ? selectedResident.assigned_staff
                                .map((staff) => staff.name)
                                .join(", ")
                            : "No staff assigned"}
                        </span>
                      </div>
                      <div>
                        <b>Audit trail</b>
                        <span>
                          {selectedResident.audit_entries.length} recorded
                          actions
                        </span>
                      </div>
                    </div>
                    <form className="resident-form" onSubmit={updateResident}>
                      <div className="form-grid">
                        <label>
                          Resident number
                          <input
                            name="residentNumber"
                            defaultValue={selectedResident.resident_number}
                            pattern="RES[0-9]{4}"
                            title="Use the format RES####, such as RES9834"
                            required
                          />
                        </label>
                        <label>
                          Full name
                          <input
                            name="fullName"
                            defaultValue={selectedResident.full_name}
                            required
                          />
                        </label>
                        <label>
                          Date of birth
                          <input
                            name="dateOfBirth"
                            type="date"
                            defaultValue={
                              selectedResident.date_of_birth?.slice(0, 10) ?? ""
                            }
                          />
                        </label>
                        <GenderField
                          key={selectedResident.id}
                          value={selectedResident.gender}
                        />
                        <label>
                          Admission date
                          <input
                            name="admissionDate"
                            type="date"
                            defaultValue={
                              selectedResident.admission_date?.slice(0, 10) ??
                              ""
                            }
                          />
                        </label>
                        <label>
                          Phone number
                          <input
                            name="phone"
                            type="tel"
                            inputMode="tel"
                            pattern="[0-9+(). -]+"
                            minLength={10}
                            onChange={(event) => {
                              event.currentTarget.value =
                                event.currentTarget.value.replace(
                                  /[^0-9+().\s-]/g,
                                  "",
                                );
                            }}
                            defaultValue={selectedResident.phone ?? ""}
                          />
                        </label>
                        <label>
                          Emergency contact name
                          <input
                            name="emergencyContactName"
                            defaultValue={selectedEmergencyContact.name}
                            placeholder="Full name"
                          />
                        </label>
                        <label>
                          Emergency contact phone
                          <input
                            name="emergencyContactPhone"
                            type="tel"
                            inputMode="tel"
                            defaultValue={selectedEmergencyContact.phone}
                            placeholder="Phone number"
                          />
                        </label>
                        <label className="full-span">
                          Address
                          <textarea
                            name="address"
                            rows={2}
                            defaultValue={selectedResident.address ?? ""}
                          />
                        </label>
                        <label>
                          Allergies
                          <input
                            name="allergies"
                            defaultValue={selectedResident.allergies ?? ""}
                          />
                        </label>
                        <label>
                          Dietary requirements
                          <input
                            name="dietaryRequirements"
                            defaultValue={
                              selectedResident.dietary_requirements ?? ""
                            }
                          />
                        </label>
                        <label>
                          Mobility requirements
                          <input
                            name="mobilityRequirements"
                            defaultValue={
                              selectedResident.mobility_requirements ?? ""
                            }
                          />
                        </label>
                        <label className="full-span">
                          Individual support needs
                          <textarea
                            name="supportNeeds"
                            rows={2}
                            defaultValue={selectedResident.support_needs ?? ""}
                          />
                        </label>
                        <label className="full-span">
                          Additional notes
                          <textarea
                            name="additionalNotes"
                            rows={3}
                            defaultValue={
                              selectedResident.additional_notes ?? ""
                            }
                          />
                        </label>
                      </div>
                      {error && <div className="form-error">{error}</div>}
                      <div className="form-actions">
                        <button className="primary-button" disabled={saving}>
                          {saving ? "Saving..." : "Update resident"}
                        </button>
                      </div>
                    </form>
                    <div className="audit-list">
                      {selectedResident.audit_entries
                        .slice(0, 10)
                        .map((entry) => (
                          <div className="audit-row" key={entry.id}>
                            <strong>{entry.action}</strong>
                            <span>
                              {entry.actor} ·{" "}
                              <ClientDate
                                value={entry.created_at}
                                mode="date"
                              />
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Current residents</span>
                <h3>Residents</h3>
              </div>
              <span className="status-pill ok">Live records</span>
            </div>
            {filteredResidents.length === 0 ? (
              <div className="empty-state compact">
                <div className="empty-icon">◉</div>
                <strong>No residents found</strong>
                <span>
                  {search
                    ? "Try a different search."
                    : "Add the first resident to begin care documentation."}
                </span>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Resident</th>
                      <th>Resident number</th>
                      <th>Assigned staff</th>
                      <th>Admission</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResidents.map((resident) => (
                      <tr key={resident.id}>
                        <td>
                          <button
                            className="table-link"
                            onClick={() => {
                              setResidentTab("overview");
                              openResident(resident.id);
                            }}
                          >
                            <strong>{resident.full_name}</strong>
                            <span className="table-sub">
                              {resident.gender || "Personal profile"}
                            </span>
                          </button>
                        </td>
                        <td>{resident.resident_number}</td>
                        <td>
                          {resident.assigned_staff.length
                            ? resident.assigned_staff
                                .map((staff) => staff.name)
                                .join(", ")
                            : "Unassigned"}
                        </td>
                        <td>
                          <ClientDate
                            value={resident.admission_date}
                            mode="date"
                          />
                        </td>
                        <td>
                          <span className="status-pill ok">
                            {resident.status}
                          </span>
                        </td>
                        <td>
                          <TableActionMenu
                            actions={[
                              {
                                label: "Add resident note",
                                icon: <ResidentActionIcon type="note" />,
                                onSelect: () => setNoteResidentId(resident.id),
                              },
                              {
                                label: "View / edit",
                                icon: <ResidentActionIcon type="edit" />,
                                onSelect: () => {
                                  setResidentTab("overview");
                                  openResident(resident.id);
                                },
                              },
                              {
                                label: "Resident notes",
                                icon: <ResidentActionIcon type="note" />,
                                onSelect: () => {
                                  setResidentTab("notes");
                                  openResident(resident.id);
                                },
                              },
                              ...(canAssign
                                ? [
                                    {
                                      label: "Assign Staff",
                                      icon: (
                                        <ResidentActionIcon type="assign" />
                                      ),
                                      onSelect: () =>
                                        setAssignResidentId(resident.id),
                                    },
                                  ]
                                : []),
                              ...(canDelete
                                ? [
                                    {
                                      label: "Delete resident",
                                      icon: (
                                        <ResidentActionIcon type="delete" />
                                      ),
                                      danger: true,
                                      onSelect: () => setDeleteResident(resident),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(deleteResident)}
        title="Delete resident record?"
        message={
          deleteResident
            ? `${deleteResident.full_name}'s profile and all related records will be permanently removed.`
            : ""
        }
        warning="Warning: This cannot be undone. It will delete the resident's notes, care plans, assessments, medications, assignments, and care documentation."
        onCancel={() => {
          if (!deletingResident) setDeleteResident(null);
        }}
        onConfirm={removeResident}
        busy={deletingResident}
      />
    </main>
  );
}

function ResidentActionIcon({
  type,
}: {
  type: "edit" | "note" | "assign" | "delete";
}) {
  const path =
    type === "edit"
      ? "M4 17.5V20h2.5L18.8 7.7a1.8 1.8 0 0 0-2.5-2.5L4 17.5ZM14.8 6.7l2.5 2.5"
      : type === "note"
        ? "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 9h8M8 13h6M8 17h4"
        : type === "assign"
          ? "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM16 11a3 3 0 1 0 0-6M18 15a3.5 3.5 0 0 1 2 3.5V20"
          : "M6 7h12M9 7V5h6v2M8 10v7M12 10v7M16 10v7M5 7l1 14h12l1-14";
  return (
    <svg className="action-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function GenderField({ value = "" }: { value?: string | null }) {
  const knownGender = value === "Male" || value === "Female" ? value : "";
  const [selection, setSelection] = useState(
    knownGender || (value ? "other" : ""),
  );

  return (
    <>
      <label>
        Gender
        <select
          name="gender"
          defaultValue={selection}
          onChange={(event) => setSelection(event.target.value)}
        >
          <option value="">Select gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="other">Other</option>
        </select>
      </label>
      {selection === "other" && (
        <label>
          Specify gender
          <input
            name="genderOther"
            defaultValue={knownGender ? "" : value ?? ""}
            placeholder="Enter gender"
          />
        </label>
      )}
    </>
  );
}

function NotesTimeline({ entries }: { entries: Resident["notes_entries"] }) {
  if (!entries.length)
    return (
      <div className="notes-empty">
        <div className="empty-icon">✦</div>
        <strong>No resident notes yet</strong>
        <span>
          Resident notes written for this resident will appear here in chronological
          order.
        </span>
      </div>
    );
  return (
    <div className="notes-feed resident-notes-scroll">
      <div className="notes-feed-header">
        <div>
          <span className="eyebrow">Staff journal</span>
          <h3>Notes from the care team</h3>
        </div>
        <span className="status-pill ok">
          {entries.length} notes · Latest first
        </span>
      </div>
      {entries.map((entry) => {
        const initials = entry.staff
          .split(/\s+/)
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();
        return (
          <article className="note-post" key={entry.id}>
            <div className="note-post-avatar">{initials}</div>
            <div className="note-post-main">
              <div className="note-post-head">
                <div>
                  <strong>{entry.staff}</strong>
                  <span>
                    @care-team · <ClientDate value={entry.logged_at} />
                  </span>
                </div>
                <span className="note-post-ref">Care note</span>
              </div>
              <NoteContent note={entry.note} />
              <div className="note-post-footer">
                <span>✦ {entry.shift} shift</span>
                <span>● {entry.status}</span>
                <span>Resident care</span>
                <div className="note-card-actions no-print">
                  <a
                    href={`/api/exports/resident-notes/${entry.id}?view=1`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Print note
                  </a>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function NoteContent({ note }: { note: string }) {
  return (
    <div className="note-content">
      {note.split(/\n\n+/).map((section, index) => {
        const separator = section.indexOf(":");
        if (separator === -1)
          return <p key={`${section}-${index}`}>{section}</p>;
        return (
          <p key={`${section}-${index}`}>
            <strong className="note-label">
              {section.slice(0, separator + 1)}
            </strong>
            <span className="note-description">
              {section.slice(separator + 1).trim()}
            </span>
          </p>
        );
      })}
    </div>
  );
}
