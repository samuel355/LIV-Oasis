"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import SearchableSelect from "@/app/components/searchable-select";
import DatePicker from "@/app/components/date-picker";

export type Medication = {
  id: string;
  resident_id: string;
  resident_name: string;
  medication_name: string;
  prescribed_dose: string;
  route: string;
  frequency: string;
  scheduled_times: string | null;
  start_date: string | Date | null;
  end_date: string | Date | null;
};
export type Administration = {
  id: string;
  medication_id: string;
  resident_id: string;
  scheduled_time: string;
  status: string;
  medication_name: string;
  prescribed_dose: string;
  route: string;
  resident_name: string;
  outcome_notes?: string | null;
  admin_initials?: string | null;
  staff_name?: string;
  created_at?: string;
};

function monthStart(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}
function isoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}
function monthLabel(value: Date) {
  return value.toLocaleDateString("en-CA", { month: "long", year: "numeric" });
}
function eventDateKey(value: string) {
  return isoDate(new Date(value));
}
function displayTime(value: string, format: "12" | "24") {
  return new Date(value).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: format === "12",
  });
}
function sameSlot(first: string, second: string) {
  return (
    Math.abs(new Date(first).getTime() - new Date(second).getTime()) < 60_000
  );
}
function scheduledDateTime(date: Date, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
  ).toISOString();
}
function normalizeTimeInput(value: string) {
  const match = value.trim().match(/^(\d{1,2})(?::?(\d{2}))$/);
  if (!match) return value;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}
function dateOnly(value: string | Date | null | undefined) {
  if (!value) return "";
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}
function isBeforeDate(value: Date, today: string) {
  return isoDate(value) < today;
}
function sanitizeTimeDraft(value: string, previous: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (!digits) return "";
  if (digits[0] > "2") return previous;
  if (digits.length > 1 && digits[0] === "2" && digits[1] > "3")
    return previous;
  if (digits.length > 2 && digits[2] > "5") return previous;
  return digits.length > 2
    ? `${digits.slice(0, 2)}:${digits.slice(2)}`
    : digits;
}
const frequencyPresets = [
  { value: "once daily", label: "Once daily", count: 1, defaults: ["08:00"] },
  {
    value: "twice daily",
    label: "Twice daily",
    count: 2,
    defaults: ["08:00", "20:00"],
  },
  {
    value: "three times daily",
    label: "Three times daily",
    count: 3,
    defaults: ["08:00", "14:00", "20:00"],
  },
  {
    value: "four times daily",
    label: "Four times daily",
    count: 4,
    defaults: ["08:00", "12:00", "16:00", "20:00"],
  },
  { value: "custom", label: "Custom schedule", count: 1, defaults: ["08:00"] },
];
function buildMonthDays(value: Date) {
  const first = monthStart(value);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}
function scheduledTimes(medication: Medication) {
  const values = (medication.scheduled_times || "")
    .split(",")
    .map((time) => time.trim())
    .filter(Boolean);
  return values.length ? values : ["09:00"];
}
function medicationStartsOn(medication: Medication, initialDate: string) {
  return dateOnly(medication.start_date) || initialDate.slice(0, 10);
}
function nameInitials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 6)
    .toUpperCase();
}

export default function MedicationWorkspace({
  initialDate,
  userFullName,
  residents,
  initialMedications,
  initialAdministrations,
  canManage,
  canAdminister,
  embeddedResidentId,
}: {
  initialDate: string;
  userFullName: string;
  residents: { id: string; resident_number: string; full_name: string }[];
  initialMedications: Medication[];
  initialAdministrations: Administration[];
  canManage: boolean;
  canAdminister: boolean;
  embeddedResidentId?: string;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(() => monthStart(new Date(initialDate)));
  const [selectedDate, setSelectedDate] = useState(() => new Date(initialDate));
  const [selectedResidentId, setSelectedResidentId] = useState(
    embeddedResidentId ?? residents[0]?.id ?? "",
  );
  const [formStartDate, setFormStartDate] = useState(initialDate.slice(0, 10));
  const [frequency, setFrequency] = useState("once daily");
  const [scheduleTimes, setScheduleTimes] = useState(["08:00"]);
  const [timeFormat, setTimeFormat] = useState<"12" | "24">("24");
  const [adminInitials, setAdminInitials] = useState<Record<string, string>>(
    {},
  );
  const [viewMode, setViewMode] = useState<"year" | "month" | "week" | "day">(
    "year",
  );
  const [administrations, setAdministrations] = useState<Administration[]>(
    initialAdministrations,
  );
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const residentMedications = useMemo(
    () =>
      initialMedications.filter(
        (medication) => medication.resident_id === selectedResidentId,
      ),
    [initialMedications, selectedResidentId],
  );
  const selectedResident = residents.find(
    (resident) => resident.id === selectedResidentId,
  );
  const userInitials = nameInitials(userFullName);

  const calendarDays = useMemo(() => {
    const start = new Date(monthStart(month));
    start.setDate(start.getDate() - start.getDay());
    const dayCount = viewMode === "month" ? 42 : viewMode === "week" ? 7 : 1;
    const anchor = viewMode === "day" ? selectedDate : start;
    if (viewMode === "week") {
      anchor.setDate(selectedDate.getDate() - selectedDate.getDay());
    }
    return Array.from({ length: dayCount }, (_, index) => {
      const date = new Date(anchor);
      date.setDate(anchor.getDate() + index);
      return date;
    });
  }, [month, selectedDate, viewMode]);

  const events = useMemo(
    () =>
      calendarDays.flatMap((date) =>
        residentMedications.flatMap((medication) => {
          const dateString = isoDate(date);
          if (dateString < medicationStartsOn(medication, initialDate))
            return [];
          if (medication.end_date && dateString > dateOnly(medication.end_date))
            return [];
          return scheduledTimes(medication).map((time) => ({
            medication,
            scheduledTime: scheduledDateTime(date, time),
          }));
        }),
      ),
    [calendarDays, residentMedications, initialDate],
  );

  const selectedEvents = events.filter(
    (event) => isoDate(selectedDate) === eventDateKey(event.scheduledTime),
  );
  const eventsByDay = useMemo(
    () =>
      new Map(
        calendarDays.map((date) => [
          isoDate(date),
          events.filter(
            (event) => eventDateKey(event.scheduledTime) === isoDate(date),
          ),
        ]),
      ),
    [calendarDays, events],
  );
  const title = monthLabel(month);
  const year = month.getFullYear();
  const yearMonths = useMemo(
    () => Array.from({ length: 12 }, (_, index) => new Date(year, index, 1)),
    [year],
  );
  const yearOptions = useMemo(
    () => Array.from({ length: 201 }, (_, index) => year - 100 + index),
    [year],
  );

  useEffect(() => {
    const savedFormat = window.localStorage.getItem("mar-time-format");
    if (savedFormat === "12" || savedFormat === "24")
      setTimeFormat(savedFormat);
  }, []);

  useEffect(() => {
    const start =
      viewMode === "day" ? new Date(selectedDate) : monthStart(month);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    if (viewMode === "day") end.setDate(end.getDate() + 1);
    else if (viewMode === "week") end.setDate(end.getDate() + 7);
    else end.setMonth(end.getMonth() + 1);
    fetch(
      `/api/medications/administration?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`,
    )
      .then(async (response) =>
        response.ok
          ? (response.json() as Promise<{ administrations: Administration[] }>)
          : { administrations: [] },
      )
      .then((result) => setAdministrations(result.administrations))
      .catch(() => setAdministrations([]));
  }, [month, selectedDate, viewMode]);

  async function mark(
    event: { medication: Medication; scheduledTime: string },
    status: string,
  ) {
    const initialsKey = `${event.medication.id}:${event.scheduledTime}`;
    const initials = (adminInitials[initialsKey] ?? "").trim().toUpperCase();
    if (status === "administered" && !/^[A-Z]{2,6}$/.test(initials)) {
      setError(
        `Enter your initials (${userInitials}) before recording this dose.`,
      );
      return;
    }
    setSaving(true);
    setError("");
    const response = await fetch("/api/medications/administration", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        medicationId: event.medication.id,
        residentId: event.medication.resident_id,
        scheduledTime: event.scheduledTime,
        status,
        adminInitials: initials,
      }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to update MAR");
    else {
      setAdministrations((current) => [
        ...current.filter(
          (item) =>
            !(
              item.medication_id === event.medication.id &&
              sameSlot(item.scheduled_time, event.scheduledTime)
            ),
        ),
        {
          id: crypto.randomUUID(),
          medication_id: event.medication.id,
          resident_id: event.medication.resident_id,
          scheduled_time: event.scheduledTime,
          status,
          medication_name: event.medication.medication_name,
          prescribed_dose: event.medication.prescribed_dose,
          route: event.medication.route,
          resident_name: event.medication.resident_name,
          admin_initials: initials,
          staff_name: "You",
          created_at: new Date().toISOString(),
        },
      ]);
      router.refresh();
    }
    setSaving(false);
  }

  async function submitPrescription(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/medications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, scheduledTimes: scheduleTimes }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to save medication");
    else {
      setShowForm(false);
      router.refresh();
    }
    setSaving(false);
  }

  function openSetMedication(date: Date) {
    if (isBeforeDate(date, initialDate.slice(0, 10))) return;
    setFormStartDate(isoDate(date));
    setFrequency("once daily");
    setScheduleTimes(["08:00"]);
    setShowForm(true);
  }

  function changeFrequency(value: string) {
    setFrequency(value);
    const preset = frequencyPresets.find((option) => option.value === value);
    if (preset)
      setScheduleTimes((current) =>
        Array.from(
          { length: preset.count },
          (_, index) => current[index] || preset.defaults[index],
        ),
      );
  }

  const renderMonthGrid = (monthValue: Date, compact = false) => {
    const days = buildMonthDays(monthValue);
    return (
      <div className={`mar-grid ${compact ? "compact" : ""}`}>
        {days.map((date) => {
          const dayEvents = residentMedications.flatMap((medication) => {
            const dateString = isoDate(date);
            if (dateString < medicationStartsOn(medication, initialDate))
              return [];
            if (
              medication.end_date &&
              dateString > dateOnly(medication.end_date)
            )
              return [];
            return scheduledTimes(medication).map((time) => ({
              medication,
              scheduledTime: scheduledDateTime(date, time),
            }));
          });
          const selected = isoDate(selectedDate) === isoDate(date);
          const stableToday = isoDate(new Date(initialDate)) === isoDate(date);
          return (
            <button
              type="button"
              className={`mar-day ${dayEvents.length ? "has-medication" : ""} ${date.getMonth() !== monthValue.getMonth() ? "muted" : ""} ${selected ? "selected" : ""} ${stableToday ? "today" : ""}`}
              key={isoDate(date)}
              onClick={() => {
                setSelectedDate(date);
                setMonth(monthStart(date));
                setViewMode(compact ? "month" : "day");
              }}
            >
              <span className="mar-day-number">{date.getDate()}</span>
              {dayEvents.length > 0 && (
                <span
                  className="mar-medication-indicator"
                  aria-label={`${dayEvents.length} scheduled medication dose${dayEvents.length === 1 ? "" : "s"}`}
                />
              )}
              {!compact && (
                <div className="mar-day-events">
                  {dayEvents.slice(0, 3).map((event) => (
                    <span
                      className="mar-event-chip"
                      key={`${event.medication.id}-${event.scheduledTime}`}
                    >
                      <b>{displayTime(event.scheduledTime, timeFormat)}</b>{" "}
                      {event.medication.medication_name}
                    </span>
                  ))}
                  {dayEvents.length > 3 && (
                    <span className="mar-more">
                      +{dayEvents.length - 3} more
                    </span>
                  )}
                </div>
              )}
              {dayEvents.length > 0 && <i>{dayEvents.length}</i>}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <main className={`app-shell mar-page ${embeddedResidentId ? "embedded-mar-page" : ""}`}>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Medication administration record</span>
            <h1>Resident MAR calendar</h1>
          </div>
          {canManage ? (
            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
            >
              + Set medication
            </button>
          ) : (
            <a className="text-button" href="/">
              ← Back to overview
            </a>
          )}
        </header>
        <div className="page-body">
          <div className="mar-resident-banner">
            <div>
              <span className="eyebrow">Resident MAR</span>
              <h2>{selectedResident?.full_name || "No resident selected"}</h2>
              <p>
                {selectedResident
                  ? `${selectedResident.resident_number} · Medication schedule and administration record`
                  : "Choose an assigned resident to view their MAR."}
              </p>
            </div>
            {!embeddedResidentId && (
              <label>
                Resident
                <SearchableSelect
                  value={selectedResidentId}
                  onChange={setSelectedResidentId}
                  placeholder="Search assigned residents"
                  options={residents.map((resident) => ({
                    value: resident.id,
                    label: `${resident.full_name} · ${resident.resident_number}`,
                  }))}
                />
              </label>
            )}
          </div>
          {residentMedications.length === 0 ? (
            <section className="mar-empty-state">
              <span className="eyebrow">Medication schedule</span>
              <h3>No ongoing medication</h3>
              <p>
                No active medication has been set for this resident. The MAR
                calendar will appear here once a medication is added.
              </p>
              {canManage && (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setShowForm(true)}
                >
                  Set medication
                </button>
              )}
            </section>
          ) : (
            <>
          <div className="heading-row mar-heading-row">
            <div>
              <span className="eyebrow">
                {viewMode === "year"
                  ? "Annual overview"
                  : "Scheduled medication"}
              </span>
              <div className="mar-title-line">
                <h2>
                  {viewMode === "year"
                    ? year
                    : viewMode === "day"
                      ? selectedDate.toLocaleDateString("en-CA", {
                          dateStyle: "full",
                        })
                      : viewMode === "week"
                        ? `Week of ${selectedDate.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`
                        : title}
                </h2>
                {viewMode === "year" && (
                  <label className="year-jump">
                    Year
                    <select
                      value={year}
                      aria-label="Choose year"
                      onChange={(event) =>
                        setMonth(
                          new Date(
                            Number(event.target.value),
                            month.getMonth(),
                            1,
                          ),
                        )
                      }
                    >
                      {yearOptions.map((option) => (
                        <option value={option} key={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
            <div className="calendar-controls">
              <button
                className={`subtle-button ${viewMode === "year" ? "active" : ""}`}
                onClick={() => setViewMode("year")}
              >
                Year
              </button>
              <button
                className={`subtle-button ${viewMode === "month" ? "active" : ""}`}
                onClick={() => setViewMode("month")}
              >
                Month
              </button>
              <button
                className={`subtle-button ${viewMode === "week" ? "active" : ""}`}
                onClick={() => setViewMode("week")}
              >
                Week
              </button>
              <button
                className={`subtle-button ${viewMode === "day" ? "active" : ""}`}
                onClick={() => setViewMode("day")}
              >
                Day
              </button>
              <button
                className="subtle-button"
                aria-label="Previous period"
                onClick={() => {
                  if (viewMode === "year")
                    setMonth(new Date(year - 1, month.getMonth(), 1));
                  else if (viewMode === "month")
                    setMonth(new Date(year, month.getMonth() - 1, 1));
                  else if (viewMode === "week")
                    setSelectedDate(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth(),
                        selectedDate.getDate() - 7,
                      ),
                    );
                  else
                    setSelectedDate(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth(),
                        selectedDate.getDate() - 1,
                      ),
                    );
                }}
              >
                ←
              </button>
              <button
                className="subtle-button today-button"
                onClick={() => {
                  const today = new Date(initialDate);
                  setMonth(monthStart(today));
                  setSelectedDate(today);
                  setViewMode("day");
                }}
              >
                Today
              </button>
              <button
                className="subtle-button"
                aria-label="Next period"
                onClick={() => {
                  if (viewMode === "year")
                    setMonth(new Date(year + 1, month.getMonth(), 1));
                  else if (viewMode === "month")
                    setMonth(new Date(year, month.getMonth() + 1, 1));
                  else if (viewMode === "week")
                    setSelectedDate(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth(),
                        selectedDate.getDate() + 7,
                      ),
                    );
                  else
                    setSelectedDate(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth(),
                        selectedDate.getDate() + 1,
                      ),
                    );
                }}
              >
                →
              </button>
            </div>
          </div>
          {viewMode === "year" ? (
            <section className="year-calendar">
              {yearMonths.map((monthValue) => (
                <article
                  className={`year-month-card ${monthValue.getMonth() === month.getMonth() ? "current" : ""}`}
                  key={monthValue.toISOString()}
                >
                  <button
                    type="button"
                    className="year-month-title"
                    onClick={() => {
                      setMonth(monthValue);
                      setSelectedDate(monthValue);
                      setViewMode("month");
                    }}
                  >
                    {monthLabel(monthValue)}
                  </button>
                  <div className="year-weekdays">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                      (day) => (
                        <span key={day}>{day}</span>
                      ),
                    )}
                  </div>
                  {renderMonthGrid(monthValue, true)}
                </article>
              ))}
            </section>
          ) : (
            <div className="mar-layout">
              <section
                className={`panel mar-calendar ${viewMode === "day" ? "mar-day-view" : ""}`}
              >
                <div className="mar-weekdays">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                    (day) => (
                      <span key={day}>{day}</span>
                    ),
                  )}
                </div>
                <div className="mar-grid">
                  {calendarDays.map((date) => {
                    const dayEvents = eventsByDay.get(isoDate(date)) ?? [];
                    const selected = isoDate(selectedDate) === isoDate(date);
                    const stableToday =
                      isoDate(new Date(initialDate)) === isoDate(date);
                    const completed = dayEvents.filter((event) =>
                      administrations.some(
                        (record) =>
                          record.medication_id === event.medication.id &&
                          sameSlot(
                            record.scheduled_time,
                            event.scheduledTime,
                          ) &&
                          record.status === "administered",
                      ),
                    ).length;
                    return (
                      <button
                        type="button"
                        className={`mar-day ${dayEvents.length ? "has-medication" : ""} ${date.getMonth() !== month.getMonth() ? "muted" : ""} ${selected ? "selected" : ""} ${stableToday ? "today" : ""}`}
                        key={isoDate(date)}
                        onClick={() => {
                          setSelectedDate(date);
                          setViewMode("day");
                        }}
                      >
                        <span className="mar-day-number">{date.getDate()}</span>
                        {dayEvents.length > 0 && (
                          <span
                            className="mar-medication-indicator"
                            aria-label={`${dayEvents.length} scheduled medication dose${dayEvents.length === 1 ? "" : "s"}`}
                          />
                        )}
                        <div className="mar-day-events">
                          {dayEvents.slice(0, 3).map((event) => (
                            <span
                              className={`mar-event-chip ${administrations.some((record) => record.medication_id === event.medication.id && sameSlot(record.scheduled_time, event.scheduledTime) && record.status === "administered") ? "done" : ""}`}
                              key={`${event.medication.id}-${event.scheduledTime}`}
                            >
                              <b>
                                {displayTime(event.scheduledTime, timeFormat)}
                              </b>{" "}
                              {event.medication.medication_name}
                            </span>
                          ))}
                          {dayEvents.length > 3 && (
                            <span className="mar-more">
                              +{dayEvents.length - 3} more
                            </span>
                          )}
                        </div>
                        {completed > 0 && (
                          <i>
                            {completed}/{dayEvents.length}
                          </i>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
              <aside className="panel mar-day-panel">
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">Daily view</span>
                    <h3>
                      {selectedDate.toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })}
                    </h3>
                  </div>
                  <label className="time-format-select">
                    Time format
                    <select
                      value={timeFormat}
                      onChange={(change) => {
                        setTimeFormat(change.target.value as "12" | "24");
                        window.localStorage.setItem(
                          "mar-time-format",
                          change.target.value,
                        );
                      }}
                    >
                      <option value="24">24-hour</option>
                      <option value="12">12-hour</option>
                    </select>
                  </label>
                  <span className="status-pill ok">
                    {selectedEvents.length} scheduled
                  </span>
                </div>
                {error && <div className="form-error">{error}</div>}{" "}
                <div className="mar-event-list">
                  {selectedEvents.length ? (
                    selectedEvents.map((event) => {
                      const record = administrations.find(
                        (item) =>
                          item.medication_id === event.medication.id &&
                          sameSlot(item.scheduled_time, event.scheduledTime),
                      );
                      const administered = record?.status === "administered";
                      const initialsKey = `${event.medication.id}:${event.scheduledTime}`;
                      return (
                        <article
                          className={`mar-event ${administered ? "completed" : ""}`}
                          key={initialsKey}
                        >
                          <div className="mar-event-time">
                            {displayTime(event.scheduledTime, timeFormat)}
                          </div>
                          <div className="mar-event-copy">
                            <strong>{event.medication.medication_name}</strong>
                            <span>
                              {event.medication.resident_name} ·{" "}
                              {event.medication.prescribed_dose} ·{" "}
                              {event.medication.route}
                            </span>
                            {record?.staff_name && (
                              <small className="mar-audit-line">
                                Recorded by {record.staff_name}
                                {record.admin_initials
                                  ? ` · Initials ${record.admin_initials}`
                                  : ""}
                                {record.created_at
                                  ? ` · ${new Date(record.created_at).toLocaleString()}`
                                  : ""}
                              </small>
                            )}{" "}
                            {canAdminister && (
                              <label className="mar-admin-initials">
                                Your initials
                                <input
                                  type="text"
                                  value={
                                    adminInitials[initialsKey] ??
                                    record?.admin_initials ??
                                    userInitials
                                  }
                                  onChange={(change) =>
                                    setAdminInitials((current) => ({
                                      ...current,
                                      [initialsKey]: change.target.value
                                        .replace(/[^a-z]/gi, "")
                                        .slice(0, 6)
                                        .toUpperCase(),
                                    }))
                                  }
                                  placeholder={userInitials}
                                  maxLength={6}
                                  pattern="[A-Z]{2,6}"
                                  required
                                  aria-label={`Your initials for ${event.medication.medication_name} at ${displayTime(event.scheduledTime, timeFormat)}`}
                                />
                                <small>
                                  Use the initials from your full name:{" "}
                                  {userInitials}
                                </small>
                              </label>
                            )}
                          </div>
                          {canAdminister && (
                            <div className="mar-check">
                              <label>
                                <input
                                  type="checkbox"
                                  checked={administered}
                                  disabled={saving}
                                  onChange={(change) =>
                                    void mark(
                                      event,
                                      change.target.checked
                                        ? "administered"
                                        : "missed",
                                    )
                                  }
                                />
                                <span>
                                  {administered ? "Taken" : "Mark taken"}
                                </span>
                              </label>
                              <button
                                type="button"
                                className="mar-save-note"
                                disabled={saving}
                                onClick={() =>
                                  void mark(
                                    event,
                                    administered ? "administered" : "missed",
                                  )
                                }
                              >
                                Save initials
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })
                  ) : (
                    <div className="mar-empty-day">
                      <p className="muted-copy">
                        {isBeforeDate(selectedDate, initialDate.slice(0, 10))
                          ? "Past dates are view-only. No medication is set for this day."
                          : "No medication is set for this day."}
                      </p>
                      {canManage &&
                        !isBeforeDate(
                          selectedDate,
                          initialDate.slice(0, 10),
                        ) && (
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => openSetMedication(selectedDate)}
                          >
                            Set medication for this day
                          </button>
                        )}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}
            </>
          )}
        </div>
      </section>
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
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">Authorized setup</span>
                <h3>Set resident medication</h3>
              </div>
              <button
                type="button"
                className="icon-close"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>
            <form className="resident-form" onSubmit={submitPrescription}>
              <div className="form-grid">
                <label>
                  Resident
                  <SearchableSelect
                    name="residentId"
                    required
                    defaultValue={selectedResidentId}
                    placeholder="Search residents"
                    options={residents.map((resident) => ({
                      value: resident.id,
                      label: `${resident.full_name} · ${resident.resident_number}`,
                    }))}
                  />
                </label>
                <label>
                  Medication name
                  <input name="medicationName" required />
                </label>
                <label>
                  Prescribed dose
                  <input
                    name="prescribedDose"
                    required
                    placeholder="e.g. 500 mg"
                  />
                </label>
                <label>
                  Route
                  <select name="route" defaultValue="oral">
                    <option>oral</option>
                    <option>topical</option>
                    <option>inhaled</option>
                    <option>injection</option>
                    <option>other</option>
                  </select>
                </label>
                <label>
                  Frequency
                  <select
                    name="frequency"
                    value={frequency}
                    onChange={(change) => changeFrequency(change.target.value)}
                    required
                  >
                    {frequencyPresets.map((option) => (
                      <option value={option.value} key={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="schedule-times-field">
                  <div className="schedule-times-heading">
                    <span>Scheduled times</span>
                    <small>
                      {frequency === "custom"
                        ? "Add the exact times each dose should appear."
                        : `${scheduleTimes.length} dose${scheduleTimes.length === 1 ? "" : "s"} will appear every day.`}
                    </small>
                  </div>
                  <div className="schedule-time-list">
                    {scheduleTimes.map((time, index) => (
                      <div
                        className="schedule-time-row"
                        key={`schedule-time-${index}`}
                      >
                        <span className="schedule-time-number">
                          {index + 1}
                        </span>{" "}
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="(?:[01]\d|2[0-3]):[0-5]\d"
                          maxLength={5}
                          aria-label={`Scheduled time ${index + 1}`}
                          placeholder="HH:MM"
                          value={time}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") event.preventDefault();
                          }}
                          onChange={(change) =>
                            setScheduleTimes((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? sanitizeTimeDraft(change.target.value, item)
                                  : item,
                              ),
                            )
                          }
                          onBlur={(change) =>
                            setScheduleTimes((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? normalizeTimeInput(change.target.value)
                                  : item,
                              ),
                            )
                          }
                          required
                        />
                        {frequency === "custom" && scheduleTimes.length > 1 && (
                          <button
                            type="button"
                            className="remove-time-button"
                            onClick={() =>
                              setScheduleTimes((current) =>
                                current.filter(
                                  (_, itemIndex) => itemIndex !== index,
                                ),
                              )
                            }
                            aria-label={`Remove scheduled time ${index + 1}`}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {frequency === "custom" && (
                    <button
                      type="button"
                      className="text-button add-time-button"
                      onClick={() =>
                        setScheduleTimes((current) => [...current, "12:00"])
                      }
                    >
                      + Add another time
                    </button>
                  )}
                </div>
                <label>
                  Start date
                  <DatePicker
                    name="startDate"
                    required
                    min={initialDate.slice(0, 10)}
                    value={formStartDate}
                    onChange={setFormStartDate}
                    ariaLabel="Choose medication start date"
                  />
                </label>
                <label>
                  End date
                  <DatePicker
                    name="endDate"
                    min={formStartDate}
                    ariaLabel="Choose medication end date"
                  />
                </label>
                <label className="full-span">
                  Special instructions
                  <textarea name="specialInstructions" rows={3} />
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
                  {saving ? "Saving..." : "Save medication"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
