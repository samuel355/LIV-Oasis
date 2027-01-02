"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type DatePickerProps = {
  name: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  max?: string;
  min?: string;
  required?: boolean;
  ariaLabel?: string;
};

const monthFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "long",
  year: "numeric",
});
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

function localDate(value: string | undefined) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function isoDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function todayIso() {
  return isoDate(new Date());
}

export default function DatePicker({
  name,
  defaultValue = "",
  value: controlledValue,
  onChange,
  max,
  min,
  required = false,
  ariaLabel = "Choose date",
}: DatePickerProps) {
  const initialDate =
    localDate(controlledValue ?? defaultValue) ??
    localDate(max ?? min ?? todayIso()) ??
    new Date();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = controlledValue ?? internalValue;
  const [month, setMonth] = useState(
    new Date(initialDate.getFullYear(), initialDate.getMonth(), 1),
  );
  const [open, setOpen] = useState(false);
  const [showYears, setShowYears] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const maxDate = localDate(max);
  const minDate = localDate(min);
  const currentYear = maxDate?.getFullYear() ?? new Date().getFullYear() + 10;
  const firstYear = minDate?.getFullYear() ?? 1900;

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setShowYears(false);
      }
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  const days = useMemo(() => {
    const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(firstDay);
    start.setDate(1 - firstDay.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [month]);

  const selectedDate = localDate(value);
  const monthIsMax =
    !!maxDate &&
    month.getFullYear() === maxDate.getFullYear() &&
    month.getMonth() === maxDate.getMonth();
  const monthIsMin =
    !!minDate &&
    month.getFullYear() === minDate.getFullYear() &&
    month.getMonth() === minDate.getMonth();
  const years = Array.from(
    { length: currentYear - firstYear + 1 },
    (_, index) => currentYear - index,
  );

  function chooseDate(date: Date) {
    const nextValue = isoDate(date);
    if ((max && nextValue > max) || (min && nextValue < min)) return;
    setInternalValue(nextValue);
    onChange?.(nextValue);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setOpen(false);
    setShowYears(false);
  }

  function changeMonth(offset: number) {
    setMonth((current) => {
      const next = new Date(current.getFullYear(), current.getMonth() + offset, 1);
      if (maxDate && next > new Date(maxDate.getFullYear(), maxDate.getMonth(), 1)) {
        return current;
      }
      if (minDate && next < new Date(minDate.getFullYear(), minDate.getMonth(), 1)) {
        return current;
      }
      return next;
    });
  }

  return (
    <div className="date-picker" ref={rootRef}>
      <input type="hidden" name={name} value={value} required={required} />
      <button
        type="button"
        className="date-picker-trigger"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
          setShowYears(false);
        }}
      >
        <span className={value ? "" : "date-picker-placeholder"}>
          {selectedDate ? dateFormatter.format(selectedDate) : "Select date"}
        </span>
        <span aria-hidden="true" className="date-picker-icon">
          ▣
        </span>
      </button>
      {open ? (
        <div className="date-picker-popover" role="dialog" aria-label={ariaLabel}>
          <div className="date-picker-header">
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Previous month"
              disabled={monthIsMin}
              onClick={() => changeMonth(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className={`date-picker-month${showYears ? " active" : ""}`}
              onClick={() => setShowYears((current) => !current)}
              aria-expanded={showYears}
            >
              {monthFormatter.format(month)}
              <span aria-hidden="true">⌄</span>
            </button>
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Next month"
              disabled={monthIsMax}
              onClick={() => changeMonth(1)}
            >
              ›
            </button>
          </div>
          {showYears ? (
            <div className="date-picker-years" aria-label="Select year">
              {years.map((year) => (
                <button
                  type="button"
                  key={year}
                  className={year === month.getFullYear() ? "selected" : ""}
                  onClick={() => {
                    setMonth(new Date(year, month.getMonth(), 1));
                    setShowYears(false);
                  }}
                >
                  {year}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="date-picker-weekdays" aria-hidden="true">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <div className="date-picker-days">
                {days.map((day) => {
                  const dayValue = isoDate(day);
                  const inMonth = day.getMonth() === month.getMonth();
                  const disabled = Boolean(
                    (max && dayValue > max) || (min && dayValue < min),
                  );
                  const selected = dayValue === value;
                  return (
                    <button
                      type="button"
                      key={dayValue}
                      className={`${inMonth ? "" : "muted "}${selected ? "selected" : ""}`}
                      disabled={disabled}
                      aria-label={dateFormatter.format(day)}
                      aria-pressed={selected}
                      onClick={() => chooseDate(day)}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {value ? (
            <button
              type="button"
              className="date-picker-clear"
              onClick={() => {
                setInternalValue("");
                onChange?.("");
              }}
            >
              Clear date
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
