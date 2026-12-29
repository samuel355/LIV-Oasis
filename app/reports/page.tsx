import { getSession } from "@/lib/auth";
import { getDatabaseSnapshot, getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { redirect } from "next/navigation";

const reportLinks = [
  [
    "Daily care reports",
    "/care-logs",
    "Review resident documentation by date, shift, and staff member.",
  ],
  [
    "Medication administration",
    "/medications",
    "Review medication schedules and administration outcomes.",
  ],
  [
    "Incident reports",
    "/incidents",
    "Review submitted incidents and follow-up status.",
  ],
  [
    "Policies and procedures",
    "/policies",
    "Read current guidance, FAQs, and operational procedures.",
  ],
  [
    "Behaviour records",
    "/behaviour",
    "Review ABC documentation and resident wellbeing trends.",
  ],
  [
    "House operations",
    "/operations",
    "Review cleaning and maintenance activity.",
  ],
];

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const snapshot = await getDatabaseSnapshot();
  const pool = getPool();
  const authorizedResidentIds = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  const residentFilter = authorizedResidentIds
    ? " WHERE resident_id = ANY($1::uuid[])"
    : "";
  const result = await pool.query<{ label: string; total: string }>(
    `SELECT 'Care logs' AS label, count(*)::text AS total FROM daily_care_logs${residentFilter}
     UNION ALL SELECT 'Medication records', count(*)::text FROM medication_administration${residentFilter}
     UNION ALL SELECT 'Incidents', count(*)::text FROM incident_reports${residentFilter}
     UNION ALL SELECT 'Policies', count(*)::text FROM policies_procedures
     UNION ALL SELECT 'Behaviour records', count(*)::text FROM behaviour_records${residentFilter}`,
    authorizedResidentIds ? [authorizedResidentIds] : [],
  );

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
          <a className="nav-item" href="/residents">
            Residents <span>◉</span>
          </a>
          <a className="nav-item" href="/care-logs">
            Daily care <span>▣</span>
          </a>
          <a className="nav-item" href="/staff-shifts">
            Staff & shifts <span>♙</span>
          </a>
          <a className="nav-item" href="/medications">
            Medication <span>✚</span>
          </a>
          <a className="nav-item" href="/incidents">
            Incidents <span>!</span>
          </a>
          <a className="nav-item" href="/policies">
            Policies & procedures <span>▣</span>
          </a>
          <a className="nav-item" href="/payroll">
            Payroll <span>↗</span>
          </a>
          <a className="nav-item" href="/behaviour">
            Behaviour <span>◌</span>
          </a>
          <a className="nav-item" href="/operations">
            House operations <span>⌂</span>
          </a>
          <a className="nav-item active" href="/reports">
            Reports <span>▤</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Management reporting</span>
            <h1>Reports and analytics</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Live database reporting</span>
              <h2>LIV Oasis report centre</h2>
            </div>
            <span className="status-pill ok">
              {snapshot.tableCount} Alberta tables connected
            </span>
          </div>
          <section className="metrics-grid" aria-label="Report totals">
            {result.rows.map((row) => (
              <a
                className="metric-card teal"
                href={
                  reportLinks.find(([label]) =>
                    label.startsWith(row.label),
                  )?.[1] ?? "/"
                }
                key={row.label}
              >
                <div className="metric-top">
                  <span>{row.label}</span>
                  <b>↗</b>
                </div>
                <strong>{row.total}</strong>
                <span className="metric-note">Live database total</span>
              </a>
            ))}
          </section>
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Available reports</span>
                <h3>Choose a reporting workspace</h3>
              </div>
              <span className="status-pill ok">Live data</span>
            </div>
            <div className="report-link-grid">
              {reportLinks.map(([title, href, description]) => (
                <a className="report-link-card" href={href} key={href}>
                  <strong>{title} ↗</strong>
                  <span>{description}</span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
