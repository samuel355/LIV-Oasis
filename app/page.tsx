import { getDatabaseSnapshot } from "@/lib/db";
import { getPool } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getAuthorizedResidentIds } from "@/lib/access";
import { redirect } from "next/navigation";
import NotificationCenter from "@/app/notifications/notification-center";
import CurrentDateTime from "@/app/components/current-date-time";
import UserMenu from "@/app/components/user-menu";
import ResidentDashboardSearch from "@/app/components/resident-dashboard-search";

type Metric = {
  label: string;
  tableNames: string[];
  href: string;
  tone: "teal" | "green" | "amber" | "navy";
};

const metrics: Metric[] = [
  { label: "Residents", tableNames: ["residents"], href: "/residents", tone: "teal" },
  { label: "Active staff", tableNames: ["staff", "staff_records"], href: "/staff-shifts", tone: "green" },
  { label: "Care logs", tableNames: ["daily_care_logs", "care_logs"], href: "/care-logs", tone: "navy" },
  { label: "Open incidents", tableNames: ["incident_reports", "incidents"], href: "/incidents", tone: "amber" }
];

function getGreeting() {
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "America/Edmonton"
  }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function metricValue(counts: Record<string, number>, tableNames: string[]) {
  return tableNames.reduce((total, tableName) => total + (counts[tableName] ?? 0), 0);
}

export default async function Dashboard() {
  const session = await getSession();
  if (!session) redirect("/login");

  let residents: { id: string; full_name: string; resident_number: string }[] = [];
  try {
    const authorizedResidentIds = await getAuthorizedResidentIds(session.id, session.role);
    const residentResult = await getPool().query<{ id: string; full_name: string; resident_number: string }>(
      `SELECT id, full_name, resident_number
       FROM residents
       WHERE status != 'discharged'
       ${authorizedResidentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""}
       ORDER BY full_name`
      , authorizedResidentIds ? [authorizedResidentIds.join(",")] : []
    );
    residents = residentResult.rows;
  } catch (error) {
    console.error("Unable to load dashboard residents", error);
  }

  let displayName = session.fullName;
  try {
    const userResult = await getPool().query<{ first_name: string | null; last_name: string | null; full_name: string }>(
      `SELECT first_name, last_name, full_name
       FROM users
       WHERE id = $1`,
      [session.id]
    );
    const user = userResult.rows[0];
    const databaseName = user
      ? [user.first_name, user.last_name].filter(Boolean).join(" ").trim()
      : "";
    if (databaseName) displayName = databaseName;
    else if (user?.full_name) displayName = user.full_name;
  } catch (error) {
    console.error("Unable to load dashboard user name", error);
  }

  let snapshot:
    | Awaited<ReturnType<typeof getDatabaseSnapshot>>
    | { connected: false; error: string };

  try {
    snapshot = await getDatabaseSnapshot();
  } catch (error) {
    snapshot = {
      connected: false,
      error: error instanceof Error ? error.message : "Database connection failed"
    };
  }

  const counts = snapshot.connected ? snapshot.counts : {};
  const greetingName = displayName.trim().split(/\s+/).at(-1) || displayName;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">O</div>
          <div>
            <strong>OASIS</strong>
            <span>Living Health Services</span>
          </div>
        </div>
        <nav className="nav-list" aria-label="Primary navigation">
          <a className="nav-item active" href="/">Overview <span>⌂</span></a>
          <a className="nav-item" href="/residents">Residents <span>◉</span></a>
          <a className="nav-item" href="/care-logs">Daily care <span>▣</span></a>
          <a className="nav-item" href="/staff-shifts">Staff & shifts <span>♙</span></a>
          <a className="nav-item" href="/medications">Medication <span>✚</span></a>
          <a className="nav-item" href="/incidents">Incidents <span>!</span></a>
          <a className="nav-item" href="/policies">Policies & procedures <span>▣</span></a>
          <a className="nav-item" href="#">Payroll <span>↗</span></a>
          <a className="nav-item" href="/behaviour">Behaviour <span>◌</span></a>
          <a className="nav-item" href="/users">User management <span>♙</span></a>
          <a className="nav-item" href="/account">My account <span>◉</span></a>
          <a className="nav-item" href="/operations">House operations <span>⌂</span></a>
          <a className="nav-item" href="/reports">Reports <span>▤</span></a>
        </nav>
        <div className="sidebar-footer">
          <div className="support-card">
            <span className="eyebrow">Need help?</span>
            <strong>Contact support</strong>
            <span>We are here for your team.</span>
          </div>
          <div className="profile-mini">
          <div className="avatar">{session.fullName.slice(0, 2).toUpperCase()}</div>
          <div><strong>{session.fullName}</strong><span>{session.role.replace("_", " ")}</span></div>
          <form action="/api/auth/logout" method="post"><button className="sidebar-logout" type="submit">Log out</button></form>
          </div>
        </div>
      </aside>

      <section className="content">
        <header className="topbar dashboard-header">
          <div className="top-actions">
            <ResidentDashboardSearch residents={residents} />
            <span className="shift-pill"><i /> Shift: Morning 07:00 - 15:30 · 4 staff on duty</span>
            <a className="quick-action" href="/care-logs">＋ New resident note</a>
            <a className="quick-action incident" href="/incidents">! Log incident</a>
            <NotificationCenter />
            <UserMenu name={session.fullName} />
          </div>
          <div className="topbar-copy">
            <CurrentDateTime />
            <h1>{getGreeting()}, {greetingName}.</h1>
            <p>Your clinical operations overview is ready.</p>
          </div>
        </header>

        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Operations overview</span>
              <h2>Today at LIV Oasis</h2>
            </div>
            <a className="primary-button" href="/residents">+ Add resident</a>
          </div>

          {!snapshot.connected && (
            <div className="alert-card">
              <strong>Dashboard data is temporarily unavailable.</strong>
              <span>{snapshot.error}. Live operational figures will appear when records are available.</span>
            </div>
          )}

          <section className="metrics-grid" aria-label="Database metrics">
            {metrics.map((metric) => (
              <a className={`metric-card ${metric.tone}`} href={metric.href} key={metric.label} aria-label={`View ${metric.label}`}>
                <div className="metric-top"><span>{metric.label}</span><b>↗</b></div>
                <strong>{metricValue(counts, metric.tableNames)}</strong>
                <span className="metric-note">{snapshot.connected ? "Current total" : "Awaiting data"}</span>
              </a>
            ))}
          </section>

          <section className="content-grid">
            <article className="panel completion-panel">
              <div className="panel-heading"><div><span className="eyebrow">Documentation</span><h3>Daily log completion</h3></div><button className="subtle-button">This week ⌄</button></div>
              <div className="chart-placeholder">
                <div className="chart-y"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
                <div className="chart-area"><div className="chart-line" /><div className="chart-bars"><i /><i /><i /><i /><i /><i /><i /></div><div className="chart-x"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div>
              </div>
              <div className="chart-foot"><span><i className="legend-dot teal-dot" />Completed records</span><strong>Connect records to view trends</strong></div>
            </article>

            <article className="panel activity-panel">
              <div className="panel-heading"><div><span className="eyebrow">System activity</span><h3>Recent activity</h3></div><button className="text-button">View all →</button></div>
              <div className="empty-state"><div className="empty-icon">◌</div><strong>No activity yet</strong><span>New records from your team will appear here.</span></div>
            </article>
          </section>

          <section className="lower-grid">
            <article className="panel">
              <div className="panel-heading"><div><span className="eyebrow">Attention required</span><h3>Open work</h3></div><button className="text-button">View all →</button></div>
              <div className="empty-row"><span className="status-dot green-dot" /><div><strong>Everything is up to date</strong><span>No outstanding tasks found in the database.</span></div></div>
            </article>
            <article className="panel">
              <div className="panel-heading"><div><span className="eyebrow">Care delivery</span><h3>Team pulse</h3></div><span className={`status-pill ${snapshot.connected ? "ok" : "warn"}`}>{snapshot.connected ? "On track" : "Needs attention"}</span></div>
              <div className="database-status"><div className="status-ring">{snapshot.connected ? "✓" : "!"}</div><div><strong>{snapshot.connected ? "Ready for today’s care" : "Care overview unavailable"}</strong><span>{snapshot.connected ? "Keep resident records, handovers, and documentation moving." : "Refresh the dashboard when operational records are available."}</span></div></div>
            </article>
          </section>
        </div>
      </section>
    </main>
  );
}

