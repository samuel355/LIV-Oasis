"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type SearchableOption = { value: string; label: string };

type SearchableSelectProps = {
  name?: string;
  options: SearchableOption[];
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  required?: boolean;
  onChange?: (value: string) => void;
};

export default function SearchableSelect({
  name,
  options,
  placeholder = "Search or select",
  value,
  defaultValue = "",
  required = false,
  onChange,
}: SearchableSelectProps) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [query, setQuery] = useState(
    () =>
      options.find((option) => option.value === (value ?? defaultValue))
        ?.label ?? "",
  );
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedValue = value ?? internalValue;
  const selected = options.find((option) => option.value === selectedValue);
  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return normalized
      ? options.filter((option) =>
          option.label.toLowerCase().includes(normalized),
        )
      : options;
  }, [options, query]);

  useEffect(() => {
    if (value !== undefined)
      setQuery(options.find((option) => option.value === value)?.label ?? "");
  }, [options, value]);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function choose(option: SearchableOption) {
    setInternalValue(option.value);
    setQuery(option.label);
    setOpen(false);
    onChange?.(option.value);
  }

  return (
    <div className="searchable-select" ref={rootRef}>
      {name && (
        <input
          type="hidden"
          name={name}
          value={selectedValue}
          required={required}
        />
      )}
      <input
        className="searchable-select-input"
        value={query}
        placeholder={placeholder}
        required={required && !selectedValue}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setInternalValue("");
          onChange?.("");
          setOpen(true);
        }}
        aria-autocomplete="list"
        aria-expanded={open}
      />
      {open && (
        <div className="searchable-select-menu" role="listbox">
          {filteredOptions.length ? (
            filteredOptions.map((option) => (
              <button
                type="button"
                className={`searchable-select-option ${option.value === selectedValue ? "selected" : ""}`}
                key={option.value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                {option.label}
              </button>
            ))
          ) : (
            <span className="searchable-select-empty">No matches found</span>
          )}
        </div>
      )}
      {selected && <span className="searchable-select-status">Selected</span>}
    </div>
  );
}
