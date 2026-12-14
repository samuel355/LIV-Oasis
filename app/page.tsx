import { getPool } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getAuthorizedResidentIds } from "@/lib/access";
import { getDashboardData } from "@/lib/dashboard-data";
import { redirect } from "next/navigation";
import NotificationCenter from "@/app/notifications/notification-center";
import CurrentDateTime from "@/app/components/current-date-time";
import UserMenu from "@/app/components/user-menu";
import ResidentDashboardSearch from "@/app/components/resident-dashboard-search";

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/Edmonton",
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function Dashboard() {
  const session = await getSession();
  if (!session) redirect("/login");

  let residents: { id: string; full_name: string; resident_number: string }[] =
    [];
  try {
    const authorizedResidentIds = await getAuthorizedResidentIds(
      session.id,
      session.role,
    );
    const residentResult = await getPool().query<{
      id: string;
      full_name: string;
      resident_number: string;
    }>(
      `SELECT id, full_name, resident_number
       FROM residents
       WHERE status != 'discharged'
       ${authorizedResidentIds ? "AND id = ANY(string_to_array($1, ',')::uuid[])" : ""}
       ORDER BY full_name`,
      authorizedResidentIds ? [authorizedResidentIds.join(",")] : [],
    );
    residents = residentResult.rows;
  } catch (error) {
    console.error("Unable to load dashboard residents", error);
  }

  let displayName = session.fullName;
  try {
    const userResult = await getPool().query<{
      first_name: string | null;
      last_name: string | null;
      full_name: string;
    }>(
      `SELECT first_name, last_name, full_name
       FROM users
       WHERE id = $1`,
      [session.id],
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

  let dashboard;
  try {
    dashboard = await getDashboardData(session);
  } catch (error) {
    console.error("Unable to load dashboard data", error);
    dashboard = null;
  }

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
          <a className="nav-item active" href="/">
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
          <a className="nav-item" href="#">
            Payroll <span>↗</span>
          </a>
          <a className="nav-item" href="/behaviour">
            Behaviour <span>◌</span>
          </a>
          <a className="nav-item" href="/users">
            User management <span>♙</span>
          </a>
          <a className="nav-item" href="/account">
            My account <span>◉</span>
          </a>
          <a className="nav-item" href="/operations">
            House operations <span>⌂</span>
          </a>
          <a className="nav-item" href="/reports">
            Reports <span>▤</span>
          </a>
        </nav>
        <div className="sidebar-footer">
          <div className="support-card">
            <span className="eyebrow">Need help?</span>
            <strong>Contact support</strong>
            <span>We are here for your team.</span>
          </div>
          <div className="profile-mini">
            <div className="avatar">
              {session.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <strong>{session.fullName}</strong>
              <span>{session.role.replace("_", " ")}</span>
            </div>
            <form action="/api/auth/logout" method="post">
              <button className="sidebar-logout" type="submit">
                Log out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <section className="content">
        <header className="topbar dashboard-header">
          <div className="top-actions">
            <ResidentDashboardSearch residents={residents} />
            <span className="shift-pill">
              <i /> Shift: Morning 07:00 - 15:30 · 4 staff on duty
            </span>
            <a className="quick-action" href="/care-logs">
              ＋ New resident note
            </a>
            <a className="quick-action incident" href="/incidents">
              ! Log incident
            </a>
            <NotificationCenter />
            <UserMenu name={session.fullName} />
          </div>
          <div className="topbar-copy">
            <CurrentDateTime />
            <h1>
              {getGreeting()}, {greetingName}.
            </h1>
            <p>Your clinical operations overview is ready.</p>
          </div>
        </header>

        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Operations overview</span>
              <h2>Today at LIV Oasis</h2>
            </div>
            <a className="primary-button" href="/residents">
              + Add resident
            </a>
          </div>

          {!dashboard && (
            <div className="alert-card">
              <strong>Dashboard data is temporarily unavailable.</strong>
              <span>
                Live operational figures could not be loaded. Refresh the
                dashboard or contact support.
              </span>
            </div>
          )}

          <section className="metrics-grid" aria-label="Database metrics">
            {[
              [
                "Residents",
                dashboard?.metrics.residents ?? 0,
                "/residents",
                "teal",
                "Current residents",
              ],
              [
                "Active staff",
                dashboard?.metrics.activeStaff ?? 0,
                "/staff-shifts",
                "navy",
                "Active accounts",
              ],
              [
                "Staff on duty",
                dashboard?.metrics.staffOnDuty ?? 0,
                "/staff-shifts",
                "green",
                "Documented today",
              ],
              [
                "Care logs submitted today",
                dashboard?.metrics.careLogsToday ?? 0,
                "/care-logs",
                "teal",
                "Completed and submitted",
              ],
              [
                "Draft care logs",
                dashboard?.metrics.pendingDocumentation ?? 0,
                "/care-logs",
                "amber",
                "Not yet submitted",
              ],
              [
                "Medication records",
                dashboard?.metrics.medicationRecordsToday ?? 0,
                "/medications",
                "navy",
                "Recorded today",
              ],
              [
                "Open incidents",
                dashboard?.metrics.openIncidents ?? 0,
                "/incidents",
                "amber",
                "Needs attention",
              ],
              [
                "Upcoming appointments",
                dashboard?.metrics.upcomingAppointments ?? 0,
                "/appointments",
                "green",
                "Scheduled",
              ],
              [
                "Maintenance requests",
                dashboard?.metrics.outstandingMaintenance ?? 0,
                "/operations",
                "amber",
                "Open or in progress",
              ],
            ].map(([label, value, href, tone, note]) => (
              <a
                className={`metric-card ${tone}`}
                href={String(href)}
                key={String(label)}
                aria-label={`View ${label}`}
              >
                <div className="metric-top">
                  <span>{label}</span>
                  <b>↗</b>
                </div>
                <strong>{value}</strong>
                <span className="metric-note">{note}</span>
              </a>
            ))}
          </section>

          <section className="content-grid">
            <article className="panel completion-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Documentation</span>
                  <h3>Daily log completion</h3>
                </div>
                <button className="subtle-button">This week ⌄</button>
              </div>
              <div className="chart-placeholder live-chart">
                <div className="chart-y">
                  <span>100%</span>
                  <span>75%</span>
                  <span>50%</span>
                  <span>25%</span>
                  <span>0%</span>
                </div>
                <div className="chart-area">
                  <div className="chart-bars">
                    {(dashboard?.completion ?? []).map((day) => (
                      <i
                        key={day.day}
                        style={{
                          height: `${day.total ? Math.max(8, Math.round((day.completed / day.total) * 100)) : 0}%`,
                        }}
                        title={`${day.label}: ${day.completed}/${day.total} completed`}
                      />
                    ))}
                  </div>
                  <div className="chart-x">
                    {(dashboard?.completion ?? []).map((day) => (
                      <span key={day.day}>{day.label}</span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="chart-foot">
                <span>
                  <i className="legend-dot teal-dot" />
                  Completed records
                </span>
                <strong>
                  {dashboard?.completion.reduce(
                    (sum, day) => sum + day.completed,
                    0,
                  ) ?? 0}{" "}
                  submitted this week
                </strong>
              </div>
            </article>

            <article className="panel activity-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">System activity</span>
                  <h3>Recent activity</h3>
                </div>
                <a className="text-button" href="/notifications">
                  View all →
                </a>
              </div>
              {dashboard?.activity.length ? (
                <div className="activity-list">
                  {dashboard.activity.map((item, index) => (
                    <div
                      className="activity-item"
                      key={`${item.createdAt}-${index}`}
                    >
                      <span className="activity-dot" />
                      <div>
                        <strong>{item.title}</strong>
                        <span>
                          {item.type} · {item.detail}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">◌</div>
                  <strong>No activity yet</strong>
                  <span>New records from your team will appear here.</span>
                </div>
              )}
            </article>
          </section>

          <section className="lower-grid">
            <article className="panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Attention required</span>
                  <h3>Open work</h3>
                </div>
                <a className="text-button" href="/operations">
                  View all →
                </a>
              </div>
              {dashboard?.openWork.length ? (
                <div className="open-work-list">
                  {dashboard.openWork.map((item, index) => (
                    <a
                      className="empty-row"
                      href={item.href}
                      key={`${item.type}-${index}`}
                    >
                      <span className="status-dot amber-dot" />
                      <div>
                        <strong>{item.title}</strong>
                        <span>{item.type} · Open</span>
                      </div>
                      <b>→</b>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="empty-row">
                  <span className="status-dot green-dot" />
                  <div>
                    <strong>Everything is up to date</strong>
                    <span>No outstanding tasks found in the database.</span>
                  </div>
                </div>
              )}
            </article>
            <article className="panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">Care delivery</span>
                  <h3>Team pulse</h3>
                </div>
                <span className={`status-pill ${dashboard ? "ok" : "warn"}`}>
                  {dashboard ? "Live data" : "Needs attention"}
                </span>
              </div>
              <div className="database-status">
                <div className="status-ring">{dashboard ? "✓" : "!"}</div>
                <div>
                  <strong>
                    {dashboard
                      ? "Ready for today’s care"
                      : "Care overview unavailable"}
                  </strong>
                  <span>
                    {dashboard
                      ? `${dashboard.metrics.staffOnDuty} staff documented care today, with ${dashboard.metrics.pendingDocumentation} draft records pending.`
                      : "Refresh the dashboard when operational records are available."}
                  </span>
                </div>
              </div>
            </article>
          </section>
        </div>
      </section>
    </main>
  );
}
