"use client";

import { useEffect, useRef, useState } from "react";

type MonthPickerProps = {
  name: string;
  defaultValue?: string;
  required?: boolean;
  ariaLabel?: string;
};

const monthFormatter = new Intl.DateTimeFormat("en-CA", { month: "long" });

function monthValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function parseMonth(value: string | undefined) {
  if (!value) return null;
  const [year, month] = value.split("-").map(Number);
  return year && month ? new Date(year, month - 1, 1) : null;
}

export default function MonthPicker({
  name,
  defaultValue = "",
  required = false,
  ariaLabel = "Choose month",
}: MonthPickerProps) {
  const initial = parseMonth(defaultValue) ?? new Date();
  const [value, setValue] = useState(defaultValue);
  const [cursor, setCursor] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const [open, setOpen] = useState(false);
  const [showYears, setShowYears] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const years = Array.from({ length: 131 }, (_, index) => 2030 - index);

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

  function chooseMonth(month: number) {
    const next = new Date(cursor.getFullYear(), month, 1);
    setValue(monthValue(next));
    setCursor(next);
    setOpen(false);
    setShowYears(false);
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
          {value
            ? `${monthFormatter.format(cursor)} ${cursor.getFullYear()}`
            : "Select month"}
        </span>
        <span aria-hidden="true" className="date-picker-icon">▣</span>
      </button>
      {open ? (
        <div className="date-picker-popover" role="dialog" aria-label={ariaLabel}>
          <div className="date-picker-header">
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Previous year"
              onClick={() => setCursor((current) => new Date(current.getFullYear() - 1, current.getMonth(), 1))}
            >
              ‹
            </button>
            <button
              type="button"
              className={`date-picker-month${showYears ? " active" : ""}`}
              onClick={() => setShowYears((current) => !current)}
              aria-expanded={showYears}
            >
              {cursor.getFullYear()} <span aria-hidden="true">⌄</span>
            </button>
            <button
              type="button"
              className="date-picker-nav"
              aria-label="Next year"
              onClick={() => setCursor((current) => new Date(current.getFullYear() + 1, current.getMonth(), 1))}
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
                  className={year === cursor.getFullYear() ? "selected" : ""}
                  onClick={() => {
                    setCursor(new Date(year, cursor.getMonth(), 1));
                    setShowYears(false);
                  }}
                >
                  {year}
                </button>
              ))}
            </div>
          ) : (
            <div className="date-picker-months">
              {Array.from({ length: 12 }, (_, month) => (
                <button
                  type="button"
                  key={month}
                  className={
                    value === monthValue(new Date(cursor.getFullYear(), month, 1))
                      ? "selected"
                      : ""
                  }
                  onClick={() => chooseMonth(month)}
                >
                  {monthFormatter.format(new Date(2020, month, 1))}
                </button>
              ))}
            </div>
          )}
          {value ? (
            <button
              type="button"
              className="date-picker-clear"
              onClick={() => setValue("")}
            >
              Clear month
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
