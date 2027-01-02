"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTimeInput } from "@/lib/date-format";
import SearchableSelect from "@/app/components/searchable-select";
import ClientDate from "@/app/components/client-date";
import RichTextEditor from "@/app/components/rich-text-editor";
import ConfirmDialog from "@/app/components/confirm-dialog";
import DatePicker from "@/app/components/date-picker";

type Resident = { id: string; resident_number: string; full_name: string };
type AuditEntry = { action: string; actor: string | null; created_at: string };
type Incident = Record<string, string | null> & {
  id: string;
  resident_id: string | null;
  audit_entries: AuditEntry[];
};

const categories = [
  "accident",
  "injury",
  "fall",
  "medication_error",
  "aggressive_behaviour",
  "medical_emergency",
  "safeguarding_concern",
  "other",
];
const incidentTypeOptions = [
  ["threat_self_harm", "Threat of self harm"],
  ["suicide_attempt", "Suicide attempt"],
  ["physical_restraint", "Use of physical restraint"],
  ["death", "Death"],
  ["serious_health_change", "Serious change in health"],
  ["severe_acting_out", "Severe acting out"],
  ["violence", "Violence"],
  ["injury", "Injury"],
  ["confinement", "Confinement"],
  ["destruction", "Destruction"],
  ["charges_offences", "Charges / offences"],
  ["accident", "Accident"],
  ["drug_alcohol_abuse", "Drug / alcohol abuse"],
  ["fire", "Fire"],
  ["infectious_disease", "Infectious disease"],
  ["unplanned_discharge", "Unplanned discharge"],
  ["abuse_neglect", "Allegation of abuse / neglect"],
  ["medication_error", "Error in administration of medication"],
  ["medication_refusal", "Refusal of medication"],
  ["adverse_medication_reaction", "Adverse reaction to medication"],
  ["isolation", "Isolation"],
  ["absent_from_care", "Absent from care"],
  ["other", "Other"],
] as const;
const contactedPartyOptions = [
  ["agency_director", "Agency Director"],
  ["police", "Police"],
  ["therapist", "Therapist"],
  ["client_family", "Client's Family"],
  ["crisis_unit", "Crisis Unit"],
  ["probation", "Probation"],
  ["licensing_officer", "Licensing Officer"],
  ["caseworker", "Caseworker"],
  ["intervention_services", "Intervention Services / Supervisor"],
  ["legal_guardian", "Client's Legal Guardian"],
  ["other", "Other"],
] as const;

export default function IncidentWorkspace({
  residents,
  initialIncidents,
  canManage,
  canExport,
}: {
  residents: Resident[];
  initialIncidents: Incident[];
  canManage: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [incidents, setIncidents] = useState(initialIncidents);
  const [editing, setEditing] = useState<Incident | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [previewIncident, setPreviewIncident] = useState<Incident | null>(null);
  const [openActionsId, setOpenActionsId] = useState("");
  const [actionMenuPosition, setActionMenuPosition] = useState<{
    top: number;
    left: number;
    above: boolean;
  } | null>(null);
  const [confirmDeleteIncident, setConfirmDeleteIncident] =
    useState<Incident | null>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeActions(event: MouseEvent) {
      if (
        actionsRef.current &&
        !actionsRef.current.contains(event.target as Node)
      ) {
        setOpenActionsId("");
        setActionMenuPosition(null);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenActionsId("");
        setActionMenuPosition(null);
      }
    }
    document.addEventListener("mousedown", closeActions);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeActions);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(incident: Incident) {
    setEditing(incident);
    setError("");
    setShowForm(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(formData.entries()) as Record<
      string,
      string | string[]
    >;
    if (
      typeof values.occurredDate === "string" &&
      typeof values.occurredTime === "string"
    ) {
      values.occurredAt = `${values.occurredDate}T${values.occurredTime}`;
    }
    values.incidentTypes = formData.getAll("incidentTypes").map(String);
    values.contactedParties = formData.getAll("contactedParties").map(String);
    const response = await fetch("/api/incidents", {
      method: editing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(editing ? { ...values, id: editing.id } : values),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save incident");
    else {
      setShowForm(false);
      setEditing(null);
      router.refresh();
    }
    setSaving(false);
  }

  async function deleteIncident(incident: Incident) {
    setSaving(true);
    setError("");
    const response = await fetch("/api/incidents", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: incident.id }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to delete incident");
    else {
      setIncidents((current) =>
        current.filter((item) => item.id !== incident.id),
      );
      router.refresh();
    }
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
            <span className="eyebrow">Safety and safeguarding</span>
            <h1>Incident reporting</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Incident history</span>
              <h2>Reports</h2>
            </div>
            {canManage && (
              <button className="primary-button" onClick={openCreate}>
                + Report incident
              </button>
            )}
          </div>
          {showForm && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setShowForm(false);
                  setEditing(null);
                  setError("");
                }
              }}
            >
              <section
                className="resident-assignment-modal add-resident-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="incident-form-title"
              >
                <IncidentForm
                  incident={editing}
                  residents={residents}
                  error={error}
                  saving={saving}
                  onCancel={() => {
                    setShowForm(false);
                    setEditing(null);
                    setError("");
                  }}
                  onSubmit={submit}
                />
              </section>
            </div>
          )}
          {previewIncident && (
            <div
              className="document-preview-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setPreviewIncident(null);
                }
              }}
            >
              <section
                className="document-preview-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="incident-preview-title"
              >
                <div className="document-preview-header">
                  <div>
                    <span className="eyebrow">Incident report</span>
                    <h3 id="incident-preview-title">
                      {previewIncident.incident_reference}
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="icon-close"
                    aria-label="Close incident preview"
                    onClick={() => setPreviewIncident(null)}
                  >
                    ×
                  </button>
                </div>
                <div className="document-preview-content">
                  <iframe
                    title={`Incident report ${previewIncident.incident_reference}`}
                    src={`/api/exports/incidents/${previewIncident.id}?view=1`}
                  />
                </div>
                <div className="document-preview-footer">
                  <a
                    className="secondary-button"
                    href={`/api/exports/incidents/${previewIncident.id}`}
                  >
                    Download PDF
                  </a>
                </div>
              </section>
            </div>
          )}
          {error && !showForm && <div className="form-error">{error}</div>}
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Submitted reports</span>
                <h3>Incident history</h3>
              </div>
              <span className="status-pill warn">
                {incidents.length} records
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Resident</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Staff / audit</th>
                    <th>Status</th>
                    {(canManage || canExport) && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((incident) => {
                    const edits = incident.audit_entries.filter(
                      (entry) => entry.action === "updated",
                    );
                    return (
                      <tr key={incident.id}>
                        <td>
                          <strong>{incident.incident_reference}</strong>
                          <span className="table-sub">
                            {incident.location || "Location not recorded"}
                          </span>
                        </td>
                        <td>
                          {incident.resident_name || "Not resident-specific"}
                        </td>
                        <td>
                          {String(incident.category || "other").replaceAll(
                            "_",
                            " ",
                          )}
                        </td>
                        <td>
                          <ClientDate value={incident.occurred_at} />
                        </td>
                        <td>
                          <span className="table-sub">
                            Added by {incident.reporter_name || "Unknown"} ·{" "}
                            <ClientDate value={incident.created_at} />
                          </span>
                          {edits[0] && (
                            <span className="table-sub">
                              Edited by {edits[0].actor || "Unknown"} ·{" "}
                              <ClientDate value={edits[0].created_at} />
                            </span>
                          )}
                        </td>
                        <td>
                          <span className="status-pill warn">
                            {String(incident.status || "submitted").replaceAll(
                              "_",
                              " ",
                            )}
                          </span>
                        </td>
                        {(canManage || canExport) && (
                          <td>
                            <div
                              className="action-menu"
                              ref={
                                openActionsId === incident.id
                                  ? actionsRef
                                  : undefined
                              }
                            >
                              <button
                                type="button"
                                className="action-menu-trigger"
                                aria-expanded={openActionsId === incident.id}
                                onClick={(event) => {
                                  if (openActionsId === incident.id) {
                                    setOpenActionsId("");
                                    setActionMenuPosition(null);
                                    return;
                                  }
                                  const rect =
                                    event.currentTarget.getBoundingClientRect();
                                  const menuHeight = 190;
                                  const above =
                                    rect.bottom + menuHeight >
                                      window.innerHeight &&
                                    rect.top > menuHeight;
                                  setOpenActionsId(incident.id);
                                  setActionMenuPosition({
                                    top: above ? rect.top - 6 : rect.bottom + 6,
                                    left: Math.max(
                                      8,
                                      Math.min(
                                        rect.right - 175,
                                        window.innerWidth - 183,
                                      ),
                                    ),
                                    above,
                                  });
                                }}
                              >
                                <span className="action-menu-dots">•••</span>
                                <span>Actions</span>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="m6 9 6 6 6-6" />
                                </svg>
                              </button>
                              {openActionsId === incident.id &&
                                actionMenuPosition && (
                                  <div
                                    className="action-menu-popover action-menu-popover-fixed"
                                    role="menu"
                                    style={{
                                      top: actionMenuPosition.top,
                                      left: actionMenuPosition.left,
                                      transform: actionMenuPosition.above
                                        ? "translateY(-100%)"
                                        : undefined,
                                    }}
                                  >
                                    {canManage && (
                                      <>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          onClick={() => {
                                            setOpenActionsId("");
                                            setActionMenuPosition(null);
                                            openEdit(incident);
                                          }}
                                        >
                                          <ActionIcon type="edit" />
                                          Edit incident
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="danger-text"
                                          onClick={() => {
                                            setOpenActionsId("");
                                            setActionMenuPosition(null);
                                            setConfirmDeleteIncident(incident);
                                          }}
                                          disabled={saving}
                                        >
                                          <ActionIcon type="trash" />
                                          Delete incident
                                        </button>
                                      </>
                                    )}
                                    {canExport && (
                                      <>
                                        <a
                                          role="menuitem"
                                          href="#incident-preview"
                                          onClick={(event) => {
                                            event.preventDefault();
                                            setOpenActionsId("");
                                            setActionMenuPosition(null);
                                            setPreviewIncident(incident);
                                          }}
                                        >
                                          <ActionIcon type="view" />
                                          View PDF
                                        </a>
                                        <a
                                          role="menuitem"
                                          href={`/api/exports/incidents/${incident.id}`}
                                          onClick={() => {
                                            setOpenActionsId("");
                                            setActionMenuPosition(null);
                                          }}
                                        >
                                          <ActionIcon type="download" />
                                          Download PDF
                                        </a>
                                      </>
                                    )}
                                  </div>
                                )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(confirmDeleteIncident)}
        title="Delete incident?"
        message={
          confirmDeleteIncident
            ? `${confirmDeleteIncident.incident_reference} will be permanently deleted.`
            : ""
        }
        onCancel={() => setConfirmDeleteIncident(null)}
        onConfirm={async () => {
          const incident = confirmDeleteIncident;
          if (incident) await deleteIncident(incident);
          setConfirmDeleteIncident(null);
        }}
      />
    </main>
  );
}

function ActionIcon({
  type,
}: {
  type: "edit" | "trash" | "view" | "download";
}) {
  const paths = {
    edit: "M4 20h4L19 9l-4-4L4 16v4Zm10-13 4 4",
    trash: "M5 7h14M10 11v5m4-5v5M9 7V4h6v3m-9 0 1 13h8l1-13",
    view: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    download: "M12 3v12m0 0 4-4m-4 4-4-4M5 20h14",
  };
  return (
    <svg className="action-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[type]} />
    </svg>
  );
}

function IncidentForm({
  incident,
  residents,
  error,
  saving,
  onCancel,
  onSubmit,
}: {
  incident: Incident | null;
  residents: Resident[];
  error: string;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const occurredAt = formatDateTimeInput(incident?.occurred_at);
  const occurredDate = occurredAt.slice(0, 10);
  const occurredTime = occurredAt.slice(11, 16);
  const [otherIncidentType, setOtherIncidentType] = useState(
    String(incident?.other_incident_type || ""),
  );
  const description = String(incident?.description || "");
  const timeMatch = description.match(/^Time:\s*([^\n]+)\n/);
  const selectedIncidentTypes = Array.isArray(
    incident?.incident_types as unknown,
  )
    ? (incident?.incident_types as unknown as string[])
    : [];
  const [otherSelected, setOtherSelected] = useState(
    selectedIncidentTypes.includes("other"),
  );
  const selectedContactedParties = Array.isArray(
    incident?.contacted_parties as unknown,
  )
    ? (incident?.contacted_parties as unknown as string[])
    : [];
  return (
    <form className="panel resident-form" onSubmit={onSubmit}>
      <div className="resident-modal-head">
        <div>
          <span className="eyebrow">
            {incident ? "Edit report" : "New report"}
          </span>
          <h3 id="incident-form-title">
            {incident ? incident.incident_reference : "Incident details"}
          </h3>
        </div>
        <button
          type="button"
          className="icon-close"
          aria-label="Close incident dialog"
          onClick={onCancel}
        >
          ×
        </button>
      </div>
      <div className="form-grid">
        <label>
          Resident name
          <SearchableSelect
            name="residentId"
            required
            defaultValue={incident?.resident_id || ""}
            placeholder="Search residents"
            options={residents.map((resident) => ({
              value: resident.id,
              label: `${resident.full_name} · ${resident.resident_number}`,
            }))}
          />
        </label>
        <label>
          Incident category
          <select name="category" defaultValue={incident?.category || "other"}>
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Date of incident
          <DatePicker
            name="occurredDate"
            required
            defaultValue={occurredDate}
            ariaLabel="Choose incident date"
          />
        </label>
        <label>
          Time of incident
          <input
            name="occurredTime"
            type="time"
            required
            defaultValue={occurredTime}
          />
        </label>
        <label>
          Location of incident
          <input name="location" defaultValue={incident?.location || ""} />
        </label>
        <label>
          Agency / program
          <input
            name="agencyProgram"
            defaultValue="LIV Oasis"
            readOnly
            aria-readonly="true"
          />
        </label>
        <label>
          Position / title
          <input
            name="positionTitle"
            defaultValue={incident?.position_title || ""}
            placeholder="Caregiver, supervisor, etc."
          />
        </label>
        <label className="full-span">
          Who was involved / witness(es)
          <textarea
            name="witnesses"
            rows={2}
            defaultValue={incident?.witnesses || ""}
          />
        </label>
        <fieldset className="incident-checkbox-group full-span">
          <legend>
            Type of incident <small>(select all that apply)</small>
          </legend>
          <div className="incident-checkbox-grid">
            {incidentTypeOptions.map(([value, label]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  name="incidentTypes"
                  value={value}
                  defaultChecked={
                    selectedIncidentTypes.includes(value)
                  }
                  onChange={(event) => {
                    if (value === "other") {
                      setOtherSelected(event.currentTarget.checked);
                      setOtherIncidentType(
                        event.currentTarget.checked ? otherIncidentType : "",
                      );
                    }
                  }}
                />
                {label}
              </label>
            ))}
          </div>
          {otherSelected && (
            <label className="incident-other-field">
              Other incident type
              <input
                name="otherIncidentType"
                value={otherIncidentType}
                onChange={(event) => setOtherIncidentType(event.target.value)}
                placeholder="Describe the other incident type"
                required
              />
            </label>
          )}
        </fieldset>
        <label>
          Description time
          <input
            name="descriptionTime"
            type="time"
            defaultValue={timeMatch?.[1] || ""}
          />
        </label>
        <div className="full-span">
          <RichTextEditor
            name="description"
            label="Description of incident and action taken"
            initialValue={
              timeMatch ? description.slice(timeMatch[0].length) : description
            }
            required
          />
        </div>
        <label>
          Immediate actions
          <textarea
            name="immediateActions"
            rows={3}
            defaultValue={incident?.immediate_actions || ""}
          />
        </label>
        <label>
          Medical intervention
          <textarea
            name="medicalIntervention"
            rows={3}
            defaultValue={incident?.medical_intervention || ""}
          />
        </label>
        <fieldset className="incident-checkbox-group">
          <legend>
            People contacted <small>(select all that apply)</small>
          </legend>
          <div className="incident-checkbox-grid single-column">
            {contactedPartyOptions.map(([value, label]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  name="contactedParties"
                  value={value}
                  defaultChecked={selectedContactedParties.includes(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Contact details / notes
          <textarea
            name="peopleNotified"
            rows={3}
            defaultValue={incident?.people_notified || ""}
          />
        </label>
        <label>
          Follow-up actions
          <textarea
            name="followUpActions"
            rows={2}
            defaultValue={incident?.follow_up_actions || ""}
          />
        </label>
        <label>
          Outcome
          <textarea
            name="outcome"
            rows={2}
            defaultValue={incident?.outcome || ""}
          />
        </label>
        <label>
          Recommendations for further action
          <textarea
            name="recommendations"
            rows={2}
            defaultValue={incident?.recommendations || ""}
          />
        </label>
        <label>
          Recommendations for policy / procedures
          <textarea
            name="policyRecommendations"
            rows={2}
            defaultValue={incident?.policy_recommendations || ""}
          />
        </label>
        <label>
          Worker name
          <input
            name="workerName"
            defaultValue={incident?.worker_name || ""}
            placeholder="Print name"
          />
        </label>
        <label>
          Worker signature
          <input
            name="workerSignature"
            defaultValue={incident?.worker_signature || ""}
            placeholder="Typed signature"
          />
        </label>
        <label>
          Worker signature date
          <DatePicker
            name="workerSignatureDate"
            defaultValue={
              incident?.worker_signature_date
                ? String(incident.worker_signature_date).slice(0, 10)
                : ""
            }
            ariaLabel="Choose worker signature date"
          />
        </label>
        <label>
          Supervisor name
          <input
            name="supervisorName"
            defaultValue={incident?.supervisor_name || ""}
            placeholder="Print name"
          />
        </label>
        <label>
          Supervisor signature
          <input
            name="supervisorSignature"
            defaultValue={incident?.supervisor_signature || ""}
            placeholder="Typed signature"
          />
        </label>
        <label>
          Supervisor signature date
          <DatePicker
            name="supervisorSignatureDate"
            defaultValue={
              incident?.supervisor_signature_date
                ? String(incident.supervisor_signature_date).slice(0, 10)
                : ""
            }
            ariaLabel="Choose supervisor signature date"
          />
        </label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button type="button" className="subtle-button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary-button" disabled={saving}>
          {saving ? "Saving..." : incident ? "Save changes" : "Submit incident"}
        </button>
      </div>
    </form>
  );
}
