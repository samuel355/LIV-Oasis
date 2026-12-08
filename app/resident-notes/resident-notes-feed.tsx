"use client";

import { useMemo, useState } from "react";
import SearchableSelect from "@/app/components/searchable-select";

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
};

function NoteContent({ note }: { note: string }) {
  return <div className="note-content">
    {note.split(/\n\n+/).map((section, index) => {
      const separator = section.indexOf(":");
      if (separator === -1) return <p key={`${section}-${index}`}>{section}</p>;
      return <p key={`${section}-${index}`}><strong className="note-label">{section.slice(0, separator + 1)}</strong><span className="note-description">{section.slice(separator + 1).trim()}</span></p>;
    })}
  </div>;
}

export default function ResidentNotesFeed({ notes }: { notes: Note[] }) {
  const [residentFilter, setResidentFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [printNoteId, setPrintNoteId] = useState("");

  const residents = useMemo(() => [...new Set(notes.map((note) => note.resident_name))].sort(), [notes]);
  const staff = useMemo(() => [...new Set(notes.map((note) => note.staff_name))].sort(), [notes]);
  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notes.filter((note) => {
      const searchable = `${note.note} ${note.resident_name} ${note.staff_name} ${note.shift} ${note.status}`.toLowerCase();
      return (residentFilter === "all" || note.resident_name === residentFilter)
        && (staffFilter === "all" || note.staff_name === staffFilter)
        && (shiftFilter === "all" || note.shift === shiftFilter)
        && (statusFilter === "all" || note.status === statusFilter)
        && (!query || searchable.includes(query));
    });
  }, [notes, residentFilter, staffFilter, shiftFilter, statusFilter, search]);

  function printNotes(noteId?: string) {
    if (noteId) {
      window.open(`/api/exports/resident-notes/${noteId}`, "_blank", "noopener,noreferrer");
      return;
    }
    setPrintNoteId("");
    window.setTimeout(() => {
      window.print();
      setPrintNoteId("");
    }, 80);
  }

  return <main className={`app-shell ${printNoteId ? "printing-single" : ""}`}>
    <aside className="sidebar"><div className="brand"><div className="brand-mark">L</div><div><strong>LIV</strong><span>Oasis</span></div></div><nav className="nav-list" aria-label="Primary navigation"><a className="nav-item" href="/">Overview <span>⌂</span></a><a className="nav-item" href="/residents">Residents <span>◉</span></a><a className="nav-item active" href="/resident-notes">Resident notes <span>✦</span></a></nav></aside>
    <section className="content">
      <header className="topbar"><div><span className="eyebrow">Resident care journal</span><h1>Resident notes</h1></div><a className="text-button no-print" href="/">← Back to overview</a></header>
      <div className="page-body notes-page-body">
        <div className="heading-row no-print"><div><span className="eyebrow">Staff feed</span><h2>Notes from the care team</h2><p className="page-intro">A searchable, printable record of resident updates and daily support.</p></div><div className="notes-heading-actions"><button className="primary-button" onClick={() => printNotes()}>Print notes</button><a className="primary-button" href="/care-logs">+ Add resident note</a></div></div>
        <section className="notes-toolbar panel no-print" aria-label="Filter resident notes"><div className="notes-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes, residents, staff..." /></div><div className="notes-filters"><SearchableSelect value={residentFilter === "all" ? "" : residentFilter} onChange={(value) => setResidentFilter(value || "all")} placeholder="All residents" options={residents.map((resident) => ({ value: resident, label: resident }))} /><SearchableSelect value={staffFilter === "all" ? "" : staffFilter} onChange={(value) => setStaffFilter(value || "all")} placeholder="All staff" options={staff.map((member) => ({ value: member, label: member }))} /><select value={shiftFilter} onChange={(event) => setShiftFilter(event.target.value)}><option value="all">All shifts</option><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="night">Night</option><option value="custom">Custom</option></select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="submitted">Submitted</option><option value="draft">Draft</option></select></div></section>
        <div className="notes-feed notes-feed-page"><div className="notes-feed-header"><div><span className="eyebrow">Shared care journal</span><h3>Latest resident updates</h3></div><span className="status-pill ok">{filteredNotes.length} of {notes.length} notes</span></div>{filteredNotes.length ? filteredNotes.map((note) => <article className={`note-post ${printNoteId && printNoteId !== note.id ? "print-hidden-note" : ""}`} key={note.id}><div className="note-post-avatar">{note.staff_name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div><div className="note-post-main"><div className="note-post-head"><div><a className="note-author" href={`/staff/${note.staff_id}`}>{note.staff_name}</a><span>for <a className="note-resident" href={`/residents#${note.resident_id}`}>{note.resident_name}</a> · {note.time_label}</span></div><span className="note-post-ref">Care note</span></div><NoteContent note={note.note} /><div className="note-post-footer"><span>✦ {note.shift} shift</span><span>● {note.status}</span><span>Resident care</span><div className="note-card-actions no-print"><a href={`/residents#${note.resident_id}`}>View resident</a><a href={`/api/exports/resident-notes/${note.id}?view=1`} target="_blank" rel="noreferrer">Print note</a></div></div></div></article>) : <div className="notes-empty"><div className="empty-icon">✦</div><strong>No matching notes</strong><span>Try changing the filters or write a new daily care note.</span></div>}</div>
      </div>
    </section>
  </main>;
}
