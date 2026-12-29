"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import LivLogo from "./liv-logo";

const allLinks = [
  ["Overview / Dashboard", "/", "grid"],
  ["Residents", "/residents", "users"],
  ["Resident Notes", "/resident-notes", "note"],
  ["Shift & Handover", "/staff-shifts", "arrows"],
  ["Medication (MAR)", "/medications", "pill"],
  ["Incident Reports", "/incidents", "alert"],
  ["Behaviour Tracking", "/behaviour", "heart"],
  ["Progress Reports", "/progress-reports", "chart"],
  ["Cultural & Community Blog", "/community-events", "calendar"],
  ["Policies & Procedures", "/policies", "clipboard"],
  ["Payroll", "/payroll", "briefcase"],
  ["Reports & Audit", "/reports", "chart"],
  ["User Management", "/users", "user"],
  ["Institutions", "/institutions", "building"],
];

const staffLinks = [
  ["Residents", "/residents", "users"],
  ["Resident Notes", "/resident-notes", "note"],
  ["Medication (MAR)", "/medications", "pill"],
  ["Incident Reports", "/incidents", "alert"],
  ["Behaviour Tracking", "/behaviour", "heart"],
  ["Progress Reports", "/progress-reports", "chart"],
  ["Cultural & Community Blog", "/community-events", "calendar"],
  ["Policies & Procedures", "/policies", "clipboard"],
];

function NavigationIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="4" y="4" width="6" height="6" rx="1" />
        <rect x="14" y="4" width="6" height="6" rx="1" />
        <rect x="4" y="14" width="6" height="6" rx="1" />
        <rect x="14" y="14" width="6" height="6" rx="1" />
      </>
    ),
    users: (
      <>
        <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" />
        <circle cx="10" cy="8" r="3" />
        <path d="M16 11a3 3 0 0 0 0-6M18 15a3.5 3.5 0 0 1 2 3.5V20" />
      </>
    ),
    clipboard: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4.5V3h6v1.5M8 9h8M8 13h8M8 17h5" />
      </>
    ),
    note: (
      <>
        <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
        <path d="M8 9h8M8 13h6M8 17h4" />
      </>
    ),
    arrows: (
      <>
        <path d="M4 8h13l-3-3M20 16H7l3 3" />
      </>
    ),
    pill: (
      <>
        <path d="m8.5 8.5 7 7M7 17a4 4 0 0 1 0-5.7l4.3-4.3a4 4 0 1 1 5.7 5.7L12.7 17A4 4 0 0 1 7 17Z" />
      </>
    ),
    alert: (
      <>
        <path d="M12 4 21 20H3L12 4Z" />
        <path d="M12 9v5M12 17h.01" />
      </>
    ),
    calendar: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M8 3v4M16 3v4M4 10h16" />
      </>
    ),
    heart: (
      <path d="M20 8.5c0 5-8 10-8 10s-8-5-8-10A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 2.5Z" />
    ),
    home: (
      <>
        <path d="m3 11 9-7 9 7" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    briefcase: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5h8v2M3 12h18M10 12v2h4v-2" />
      </>
    ),
    chart: (
      <>
        <path d="M4 19V5M4 19h17" />
        <path d="m7 15 3-4 3 2 5-7" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>
    ),
    building: (
      <>
        <path d="M4 20V5l8-2 8 2v15" />
        <path d="M8 8h1M15 8h1M8 12h1M15 12h1M8 16h1M15 16h1M12 3v17" />
      </>
    ),
  };
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function GlobalSidebar({ role }: { role?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  if (pathname === "/login") return null;
  const links =
    role === "staff" || role === "caregiver" ? staffLinks : allLinks;

  return (
    <>
      <button
        className="mobile-nav-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="primary-navigation"
        aria-label={open ? "Close navigation" : "Open navigation"}
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
        <span />
      </button>
      {open && (
        <button
          className="mobile-nav-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        id="primary-navigation"
        className={`global-sidebar ${open ? "is-open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="brand">
          <LivLogo />
        </div>
        <nav className="nav-list">
          {links.map(([label, href, icon]) => (
            <Link
              className={`nav-item ${pathname === href ? "active" : ""}`}
              href={href}
              key={`${label}-${href}`}
              onClick={() => setOpen(false)}
            >
              <span className="nav-label">
                <NavigationIcon name={icon} />
                {label}
              </span>
            </Link>
          ))}
        </nav>
        <div className="global-sidebar-footer">
          <span className="eyebrow">LIV Oasis</span>
          <strong>Care records, connected</strong>
        </div>
        <form
          className="sidebar-logout-form"
          action="/api/auth/logout"
          method="post"
        >
          <button className="sidebar-logout" type="submit">
            Log out
          </button>
        </form>
      </aside>
    </>
  );
}
