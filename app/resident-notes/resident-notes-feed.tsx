"use client";

import { FormEvent, useMemo, useState } from "react";
import SearchableSelect from "@/app/components/searchable-select";
import TableActionMenu from "@/app/components/table-action-menu";
import RichTextEditor from "@/app/components/rich-text-editor";
import ConfirmDialog from "@/app/components/confirm-dialog";
import FileUpload from "@/app/components/file-upload";
import DatePicker from "@/app/components/date-picker";
import ActionToast from "@/app/components/action-toast";

type Note = {
  id: string;
  staff_id: string;
  time_label: string;
  shift: string;
  status: string;
  staff_name: string;
  resident_name: string;
  resident_id: string;
  note: string;
  entry_date: string;
  entry_time: string;
  general_presentation: string | null;
  mood: string | null;
  physical_wellbeing: string | null;
  personal_hygiene: string | null;
  meals_nutrition: string | null;
  fluid_intake: string | null;
  activities: string | null;
  community_outings: string | null;
  social_interactions: string | null;
  sleep_observations: string | null;
  health_observations: string | null;
  behavioural_observations: string | null;
  support_provided: string | null;
  support_outcome: string | null;
  additional_notes: string | null;
  created_at: string;
  updated_at: string;
  attachments: {
    id: string;
    file_name: string;
    mime_type: string;
    size_bytes: number;
    category: string;
    expires_on: string | null;
    uploaded_at: string;
  }[];
};
type ResidentSummary = {
  id: string;
  resident_number: string;
  full_name: string;
  status: string;
  date_of_birth: string | null;
  admission_date: string | null;
  phone: string | null;
  address: string | null;
  emergency_contact: string | null;
  allergies: string | null;
  support_needs: string | null;
};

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

export default function ResidentNotesFeed({
  notes,
  residents: profileResidents = [],
  createdNoteId = "",
  initialNoteId = "",
  initialEditingNoteId = "",
  initialExportNoteId = "",
  initialExportResidentId = "",
  canManageNotes = false,
}: {
  notes: Note[];
  residents?: ResidentSummary[];
  createdNoteId?: string;
  initialNoteId?: string;
  initialEditingNoteId?: string;
  initialExportNoteId?: string;
  initialExportResidentId?: string;
  canManageNotes?: boolean;
}) {
  const [residentFilter, setResidentFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const initialExportNote = notes.find(
    (note) => note.id === initialExportNoteId,
  );
  const initialExportNotes = notes.filter(
    (note) =>
      note.resident_id ===
      (initialExportNote?.resident_id ?? initialExportResidentId),
  );
  const [exportOpen, setExportOpen] = useState(
    Boolean(initialExportNote || initialExportNotes.length),
  );
  const [exportNoteId, setExportNoteId] = useState(initialExportNoteId);
  const [exportResidentId, setExportResidentId] = useState(
    initialExportNote?.resident_id ?? initialExportResidentId,
  );
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [selectedExportNoteIds, setSelectedExportNoteIds] = useState<string[]>(
    initialExportNote
      ? [initialExportNote.id]
      : initialExportNotes.map((note) => note.id),
  );
  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const [selectedResidentId, setSelectedResidentId] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState(initialNoteId);
  const [editingNoteId, setEditingNoteId] = useState(initialEditingNoteId);
  const [actionError, setActionError] = useState("");
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState("");
  const createdNote = notes.find((note) => note.id === createdNoteId);
  const orderedNotes = useMemo(() => {
    if (!createdNote) return notes;
    return [createdNote, ...notes.filter((note) => note.id !== createdNote.id)];
  }, [createdNote, notes]);

  const residents = useMemo(
    () => [...new Set(notes.map((note) => note.resident_name))].sort(),
    [notes],
  );
  const staff = useMemo(
    () => [...new Set(notes.map((note) => note.staff_name))].sort(),
    [notes],
  );
  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orderedNotes.filter((note) => {
      const searchable =
        `${note.note} ${note.resident_name} ${note.staff_name} ${note.shift} ${note.status}`.toLowerCase();
      return (
        (residentFilter === "all" || note.resident_name === residentFilter) &&
        (staffFilter === "all" || note.staff_name === staffFilter) &&
        (shiftFilter === "all" || note.shift === shiftFilter) &&
        (statusFilter === "all" || note.status === statusFilter) &&
        (!query || searchable.includes(query))
      );
    });
  }, [
    orderedNotes,
    residentFilter,
    staffFilter,
    shiftFilter,
    statusFilter,
    search,
  ]);
  const selectedResident = profileResidents.find(
    (resident) => resident.id === selectedResidentId,
  );
  const selectedNote = notes.find(
    (note) => note.id === selectedNoteId || note.id === editingNoteId,
  );
  const exportCandidates = useMemo(
    () =>
      notes.filter((note) => {
        if (!exportResidentId || note.resident_id !== exportResidentId)
          return false;
        if (exportFrom && note.entry_date < exportFrom) return false;
        if (exportTo && note.entry_date > exportTo) return false;
        return true;
      }),
    [notes, exportFrom, exportResidentId, exportTo],
  );

  async function deleteNote(id: string) {
    const response = await fetch(
      `/api/care-logs?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      setActionError("Unable to delete resident note.");
      return;
    }
    window.location.reload();
  }

  async function updateNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingNoteId) return;
    const response = await fetch("/api/care-logs", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...Object.fromEntries(new FormData(event.currentTarget).entries()),
        id: editingNoteId,
      }),
    });
    if (!response.ok) {
      setActionError("Unable to update resident note.");
      return;
    }
    window.location.reload();
  }

  function openExport(noteId = "") {
    setExportError("");
    setExportOpen(true);
    setExportNoteId(noteId);
    setExportResidentId(
      noteId ? notes.find((note) => note.id === noteId)?.resident_id || "" : "",
    );
    setExportFrom("");
    setExportTo("");
    setSelectedExportNoteIds(noteId ? [noteId] : []);
  }

  async function exportNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setExportError("");
    setExportNotice("");
    const values = new FormData(event.currentTarget);
    const residentId = String(values.get("residentId") || "");
    const from = exportFrom;
    const to = exportTo;
    if (from && to && from > to) {
      setExportError("The start date must be before the end date.");
      return;
    }
    if (!residentId) {
      setExportError("Choose a resident before exporting notes.");
      return;
    }
    const noteIds = exportNoteId ? [exportNoteId] : selectedExportNoteIds;
    if (!noteIds.length) {
      setExportError("Select at least one resident note to export.");
      return;
    }
    const format = String(values.get("format") || "pdf");
    const query = new URLSearchParams({ format });
    query.set("residentId", residentId);
    query.set("noteIds", noteIds.join(","));
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    setExporting(true);
    try {
      const response = await fetch(
        `/api/exports/resident-notes/all?${query.toString()}`,
      );
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(result?.error ?? "Unable to export resident notes");
      }
      const file = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const filename =
        disposition.match(/filename="([^"]+)"/)?.[1] ??
        `resident-notes.${format}`;
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportNotice("Resident notes exported successfully.");
      setExportOpen(false);
      setExportNoteId("");
      setExportResidentId("");
      setSelectedExportNoteIds([]);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "Unable to export resident notes",
      );
    } finally {
      setExporting(false);
    }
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
        <nav className="nav-list" aria-label="Primary navigation">
          <a className="nav-item" href="/">
            Overview <span>⌂</span>
          </a>
          <a className="nav-item" href="/residents">
            Residents <span>◉</span>
          </a>
          <a className="nav-item active" href="/resident-notes">
            Resident notes <span>✦</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Resident care journal</span>
            <h1>Resident notes</h1>
          </div>
          <a className="text-button no-print" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body notes-page-body">
          {exportNotice && (
            <ActionToast message={exportNotice} tone="success" />
          )}
          {createdNote && (
            <ActionToast
              message="Resident note added successfully."
              tone="success"
            />
          )}
          <div className="heading-row no-print">
            <div>
              <span className="eyebrow">Staff feed</span>
              <h2>Notes from the care team</h2>
              <p className="page-intro">
                A searchable, printable record of resident updates and daily
                support.
              </p>
            </div>
            <div className="notes-heading-actions">
              <button className="primary-button" onClick={() => openExport()}>
                Export notes
              </button>
              <a className="primary-button" href="/care-logs">
                + Add resident note
              </a>
            </div>
          </div>
          <section
            className="notes-toolbar panel no-print"
            aria-label="Filter resident notes"
          >
            <div className="notes-search">
              <span>⌕</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search notes, residents, staff..."
              />
            </div>
            <div className="notes-filters">
              <SearchableSelect
                value={residentFilter === "all" ? "" : residentFilter}
                onChange={(value) => setResidentFilter(value || "all")}
                placeholder="All residents"
                options={residents.map((resident) => ({
                  value: resident,
                  label: resident,
                }))}
              />
              <SearchableSelect
                value={staffFilter === "all" ? "" : staffFilter}
                onChange={(value) => setStaffFilter(value || "all")}
                placeholder="All staff"
                options={staff.map((member) => ({
                  value: member,
                  label: member,
                }))}
              />
              <select
                value={shiftFilter}
                onChange={(event) => setShiftFilter(event.target.value)}
              >
                <option value="all">All shifts</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="night">Night</option>
                <option value="custom">Custom</option>
              </select>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </section>
          <div className="notes-feed notes-feed-page">
            <div className="notes-feed-header">
              <div>
                <span className="eyebrow">Shared care journal</span>
                <h3>Latest resident updates</h3>
              </div>
              <span className="status-pill ok">
                {filteredNotes.length} of {notes.length} notes
              </span>
            </div>
            {filteredNotes.length ? (
              filteredNotes.map((note) => (
                <article
                  className={`note-post${note.id === createdNoteId ? " created-note" : ""}`}
                  key={note.id}
                >
                  <div className="note-post-avatar">
                    {note.staff_name
                      .split(/\s+/)
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="note-post-main">
                    <div className="note-post-head">
                      <div>
                        <a
                          className="note-author"
                          href={`/staff/${note.staff_id}`}
                        >
                          {note.staff_name}
                        </a>
                        <span>
                          for{" "}
                          <button
                            type="button"
                            className="note-resident"
                            onClick={() =>
                              setSelectedResidentId(note.resident_id)
                            }
                          >
                            {note.resident_name}
                          </button>{" "}
                          · {note.time_label}
                        </span>
                      </div>
                      <TableActionMenu
                        actions={[
                          {
                            label: "View resident note",
                            onSelect: () => setSelectedNoteId(note.id),
                          },
                          {
                            label: "View resident",
                            onSelect: () =>
                              setSelectedResidentId(note.resident_id),
                          },
                          {
                            label: "Export note",
                            onSelect: () => openExport(note.id),
                          },
                          ...(canManageNotes
                            ? [
                                {
                                  label: "Edit note",
                                  onSelect: () => setEditingNoteId(note.id),
                                },
                                {
                                  label: "Delete note",
                                  onSelect: () =>
                                    setConfirmDeleteNoteId(note.id),
                                  danger: true,
                                },
                              ]
                            : []),
                        ]}
                      />
                    </div>
                    <NoteContent note={note.note} />
                  </div>
                </article>
              ))
            ) : (
              <div className="notes-empty">
                <div className="empty-icon">✦</div>
                <strong>No matching notes</strong>
                <span>
                  Try changing the filters or write a new daily care note.
                </span>
              </div>
            )}
          </div>
        </div>
        {actionError && (
          <div className="form-error notes-action-error">{actionError}</div>
        )}
        {exportOpen ? (
          <div
            className="resident-modal-overlay no-print"
            role="presentation"
            onMouseDown={(event) => {
              if (!exporting && event.target === event.currentTarget) {
                setExportOpen(false);
                setExportNoteId("");
                setExportResidentId("");
              }
            }}
          >
            <section
              className="resident-assignment-modal add-resident-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="resident-notes-export-title"
            >
              <div className="resident-modal-head">
                <div>
                  <span className="eyebrow">Document export</span>
                  <h3 id="resident-notes-export-title">
                    {exportNoteId
                      ? "Export resident note"
                      : "Export resident notes"}
                  </h3>
                  <span className="resident-modal-number">
                    Uses the original Note.docx template
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-close"
                  aria-label="Close export dialog"
                  disabled={exporting}
                  onClick={() => {
                    setExportOpen(false);
                    setExportNoteId("");
                    setExportResidentId("");
                  }}
                >
                  ×
                </button>
              </div>
              <form className="resident-form" onSubmit={exportNotes}>
                <div className="form-grid">
                  <label>
                    Resident
                    <SearchableSelect
                      name="residentId"
                      required
                      value={exportResidentId}
                      onChange={(value) => {
                        setExportNoteId("");
                        setExportResidentId(value);
                        setSelectedExportNoteIds([]);
                      }}
                      placeholder="Choose resident"
                      options={profileResidents.map((resident) => ({
                        value: resident.id,
                        label: `${resident.full_name} · ${resident.resident_number}`,
                      }))}
                    />
                  </label>
                  <label>
                    From date
                    <DatePicker
                      name="from"
                      value={exportFrom}
                      onChange={(value) => {
                        setExportFrom(value);
                        setSelectedExportNoteIds([]);
                      }}
                      ariaLabel="Choose export start date"
                    />
                  </label>
                  <label>
                    To date
                    <DatePicker
                      name="to"
                      value={exportTo}
                      onChange={(value) => {
                        setExportTo(value);
                        setSelectedExportNoteIds([]);
                      }}
                      ariaLabel="Choose export end date"
                    />
                  </label>
                  <fieldset className="export-format-group">
                    <legend>Export format</legend>
                    <label>
                      <input
                        type="radio"
                        name="format"
                        value="pdf"
                        defaultChecked
                      />
                      PDF
                    </label>
                    <label>
                      <input type="radio" name="format" value="docx" />
                      Word (.docx)
                    </label>
                  </fieldset>
                </div>
                {exportResidentId && (
                  <div className="export-note-picker">
                    <div className="export-note-picker-head">
                      <strong>{exportCandidates.length} notes available</strong>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          setSelectedExportNoteIds(
                            exportCandidates.map((note) => note.id),
                          )
                        }
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => setSelectedExportNoteIds([])}
                      >
                        Clear
                      </button>
                    </div>
                    {exportCandidates.length ? (
                      exportCandidates.map((note) => (
                        <label className="export-note-option" key={note.id}>
                          <input
                            type="checkbox"
                            checked={selectedExportNoteIds.includes(note.id)}
                            onChange={(event) =>
                              setSelectedExportNoteIds((current) =>
                                event.target.checked
                                  ? [...new Set([...current, note.id])]
                                  : current.filter((id) => id !== note.id),
                              )
                            }
                          />
                          <span>
                            <strong>{note.time_label}</strong>
                            <small>
                              {note.shift} · {note.status}
                            </small>
                          </span>
                          <em>
                            {note.note.split(/\n\n+/)[0] || "Resident note"}
                          </em>
                        </label>
                      ))
                    ) : (
                      <span className="export-note-empty">
                        No notes match this resident and date range.
                      </span>
                    )}
                  </div>
                )}
                {exportError && <div className="form-error">{exportError}</div>}
                {exporting && (
                  <div className="export-progress" role="status" aria-live="polite">
                    Preparing your export. This may take a moment…
                  </div>
                )}
                <div className="form-actions">
                  <button
                    type="button"
                    className="subtle-button"
                    disabled={exporting}
                    onClick={() => {
                      setExportOpen(false);
                      setExportNoteId("");
                      setExportResidentId("");
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    className="primary-button"
                    disabled={
                      exporting ||
                      (!exportNoteId && !selectedExportNoteIds.length)
                    }
                  >
                    {exporting ? "Exporting…" : "Export selected notes"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        ) : null}
        {selectedNote && selectedNoteId && (
          <div
            className="resident-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedNoteId("");
            }}
          >
            <section
              className="resident-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="resident-note-detail-title"
            >
              <div className="resident-modal-head">
                <div>
                  <span className="eyebrow">Resident note</span>
                  <h3 id="resident-note-detail-title">
                    {selectedNote.resident_name}
                  </h3>
                  <span className="resident-modal-number">
                    Added by {selectedNote.staff_name} ·{" "}
                    {selectedNote.time_label}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-close"
                  aria-label="Close note details"
                  onClick={() => setSelectedNoteId("")}
                >
                  ×
                </button>
              </div>
              <div className="resident-modal-body">
                <div className="resident-detail-grid">
                  <div>
                    <b>Shift</b>
                    <span>{selectedNote.shift}</span>
                  </div>
                  <div>
                    <b>Status</b>
                    <span>{selectedNote.status}</span>
                  </div>
                  <div>
                    <b>Created</b>
                    <span>{selectedNote.created_at}</span>
                  </div>
                  <div>
                    <b>Last updated</b>
                    <span>{selectedNote.updated_at}</span>
                  </div>
                </div>
                <NoteContent note={selectedNote.note} />
                {canManageNotes && (
                  <div className="resident-note-attachments">
                    <span className="eyebrow">Attachments</span>
                    <FileUpload
                      entityType="resident_note"
                      entityId={selectedNote.id}
                    />
                  </div>
                )}
                <div className="form-actions">
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => setSelectedNoteId("")}
                  >
                    Close
                  </button>
                  <a
                    className="primary-button"
                    href={`/resident-notes?exportNoteId=${encodeURIComponent(selectedNote.id)}`}
                  >
                    Print / export notes
                  </a>
                </div>
              </div>
            </section>
          </div>
        )}
        {selectedNote && editingNoteId && (
          <div
            className="resident-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setEditingNoteId("");
            }}
          >
            <section
              className="resident-assignment-modal add-resident-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-resident-note-title"
            >
              <div className="resident-modal-head">
                <div>
                  <span className="eyebrow">Update record</span>
                  <h3 id="edit-resident-note-title">Edit resident note</h3>
                  <span className="resident-modal-number">
                    {selectedNote.resident_name}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-close"
                  aria-label="Close edit note dialog"
                  onClick={() => setEditingNoteId("")}
                >
                  ×
                </button>
              </div>
              <form className="resident-form" onSubmit={updateNote}>
                <input
                  type="hidden"
                  name="residentId"
                  value={selectedNote.resident_id}
                />
                <div className="form-grid">
                  <label>
                    Shift
                    <select name="shift" defaultValue={selectedNote.shift}>
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                      <option value="night">Night</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>
                  <label>
                    Status
                    <select name="status" defaultValue={selectedNote.status}>
                      <option value="submitted">Submitted</option>
                      <option value="draft">Draft</option>
                    </select>
                  </label>
                  <label>
                    Date
                    <DatePicker
                      name="entryDate"
                      defaultValue={selectedNote.entry_date.slice(0, 10)}
                      ariaLabel="Choose note date"
                    />
                  </label>
                  <label>
                    Time
                    <input
                      name="entryTime"
                      type="time"
                      defaultValue={selectedNote.entry_time.slice(0, 5)}
                    />
                  </label>
                  <div className="full-span">
                    <RichTextEditor
                      name="additionalNotes"
                      label="Observations"
                      initialValue={selectedNote.additional_notes}
                    />
                  </div>
                  <label>
                    General presentation
                    <textarea
                      name="generalPresentation"
                      rows={2}
                      defaultValue={selectedNote.general_presentation ?? ""}
                    />
                  </label>
                  <label>
                    Mood
                    <textarea
                      name="mood"
                      rows={2}
                      defaultValue={selectedNote.mood ?? ""}
                    />
                  </label>
                  <label>
                    Physical well-being
                    <textarea
                      name="physicalWellbeing"
                      rows={2}
                      defaultValue={selectedNote.physical_wellbeing ?? ""}
                    />
                  </label>{" "}
                  <label>
                    Activities
                    <textarea
                      name="activities"
                      rows={2}
                      defaultValue={selectedNote.activities ?? ""}
                    />
                  </label>
                  <label>
                    Community outings
                    <textarea
                      name="communityOutings"
                      rows={2}
                      defaultValue={selectedNote.community_outings ?? ""}
                    />
                  </label>
                  <label>
                    Social interactions
                    <textarea
                      name="socialInteractions"
                      rows={2}
                      defaultValue={selectedNote.social_interactions ?? ""}
                    />
                  </label>
                  <label>
                    Sleep observations
                    <textarea
                      name="sleepObservations"
                      rows={2}
                      defaultValue={selectedNote.sleep_observations ?? ""}
                    />
                  </label>{" "}
                  <label>
                    Health observations
                    <textarea
                      name="healthObservations"
                      rows={2}
                      defaultValue={selectedNote.health_observations ?? ""}
                    />
                  </label>
                  <label>
                    Behavioural observations
                    <textarea
                      name="behaviouralObservations"
                      rows={2}
                      defaultValue={selectedNote.behavioural_observations ?? ""}
                    />
                  </label>
                  <label>
                    Support provided
                    <textarea
                      name="supportProvided"
                      rows={2}
                      defaultValue={selectedNote.support_provided ?? ""}
                    />
                  </label>
                  <label>
                    Outcome
                    <textarea
                      name="supportOutcome"
                      rows={2}
                      defaultValue={selectedNote.support_outcome ?? ""}
                    />
                  </label>
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => setEditingNoteId("")}
                  >
                    Cancel
                  </button>
                  <button className="primary-button">Save changes</button>
                </div>
              </form>
            </section>
          </div>
        )}
        {selectedResident && (
          <div
            className="resident-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget)
                setSelectedResidentId("");
            }}
          >
            <section
              className="resident-modal resident-profile-view-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="resident-notes-profile-title"
            >
              <div className="resident-modal-head">
                <div>
                  <span className="eyebrow">Resident profile</span>
                  <h3 id="resident-notes-profile-title">
                    {selectedResident.full_name}
                  </h3>
                  <span className="resident-modal-number">
                    {selectedResident.resident_number}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-close"
                  aria-label="Close resident profile"
                  onClick={() => setSelectedResidentId("")}
                >
                  ×
                </button>
              </div>
              <div className="resident-modal-body">
                <div className="resident-detail-grid">
                  <div>
                    <b>Status</b>
                    <span>{selectedResident.status}</span>
                  </div>
                  <div>
                    <b>Date of birth</b>
                    <span>
                      {selectedResident.date_of_birth
                        ? new Date(
                            selectedResident.date_of_birth,
                          ).toLocaleDateString("en-CA")
                        : "Not recorded"}
                    </span>
                  </div>
                  <div>
                    <b>Admission date</b>
                    <span>
                      {selectedResident.admission_date
                        ? new Date(
                            selectedResident.admission_date,
                          ).toLocaleDateString("en-CA")
                        : "Not recorded"}
                    </span>
                  </div>
                  <div>
                    <b>Phone</b>
                    <span>{selectedResident.phone || "Not recorded"}</span>
                  </div>
                  <div>
                    <b>Address</b>
                    <span>{selectedResident.address || "Not recorded"}</span>
                  </div>
                  <div>
                    <b>Emergency contact</b>
                    <span>
                      {selectedResident.emergency_contact || "Not recorded"}
                    </span>
                  </div>
                  <div>
                    <b>Allergies</b>
                    <span>{selectedResident.allergies || "None recorded"}</span>
                  </div>
                  <div>
                    <b>Support needs</b>
                    <span>
                      {selectedResident.support_needs || "Not recorded"}
                    </span>
                  </div>
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => setSelectedResidentId("")}
                  >
                    Close
                  </button>
                  <a
                    className="primary-button"
                    href={`/care-logs?residentId=${encodeURIComponent(selectedResident.id)}`}
                  >
                    Add resident note
                  </a>
                </div>
              </div>
            </section>
          </div>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(confirmDeleteNoteId)}
        title="Delete resident note?"
        message="This resident note will be permanently deleted."
        onCancel={() => setConfirmDeleteNoteId("")}
        onConfirm={async () => {
          const id = confirmDeleteNoteId;
          await deleteNote(id);
          setConfirmDeleteNoteId("");
        }}
      />
    </main>
  );
}
