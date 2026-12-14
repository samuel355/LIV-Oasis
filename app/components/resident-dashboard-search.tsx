"use client";

import { useMemo, useState } from "react";
import { useEffect, useRef } from "react";

type Resident = { id: string; full_name: string; resident_number: string };

export default function ResidentDashboardSearch({
  residents,
}: {
  residents: Resident[];
}) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return residents.slice(0, 8);
    return residents
      .filter((resident) =>
        `${resident.full_name} ${resident.resident_number}`
          .toLowerCase()
          .includes(value),
      )
      .slice(0, 8);
  }, [query, residents]);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      )
        setFocused(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setFocused(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className="dashboard-resident-search" ref={searchRef}>
      <label className="top-search">
        <span>⌕</span>
        <input
          aria-label="Search residents"
          placeholder="Search residents"
          value={query}
          onFocus={() => setFocused(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setFocused(true);
          }}
        />
      </label>
      {focused && (
        <div
          className="dashboard-resident-results"
          onMouseDown={(event) => event.preventDefault()}
        >
          {matches.length ? (
            matches.map((resident) => (
              <a
                href={`/residents?residentId=${encodeURIComponent(resident.id)}`}
                key={resident.id}
                onClick={() => setFocused(false)}
              >
                <strong>{resident.full_name}</strong>
                <small>{resident.resident_number}</small>
              </a>
            ))
          ) : (
            <span>No residents found</span>
          )}
        </div>
      )}
    </div>
  );
}
