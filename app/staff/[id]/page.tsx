import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";

export default async function StaffProfilePage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await getPool().query(
    `SELECT u.id, u.full_name, u.email, u.status, r.name AS role_name,
            COALESCE((SELECT count(*) FROM resident_staff_assignments a WHERE a.staff_user_id = u.id AND a.status = 'active'), 0)::int AS resident_count,
            COALESCE((SELECT count(*) FROM daily_care_logs d WHERE d.staff_user_id = u.id), 0)::int AS note_count
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
    [params.id],
  );
  const staff = result.rows[0];
  if (!staff) redirect("/resident-notes");
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">L</div>
          <div>
            <strong>LIV</strong>
            <span>Oasis</span>
          </div>
        </div>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Care team</span>
            <h1>Staff profile</h1>
          </div>
          <a className="text-button" href="/resident-notes">
            ← Back to notes
          </a>
        </header>
        <div className="page-body">
          <section className="staff-profile-hero panel">
            <div className="staff-profile-avatar">
              {staff.full_name
                .split(/\s+/)
                .map((part: string) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <span className="eyebrow">{staff.role_name}</span>
              <h2>{staff.full_name}</h2>
              <p>{staff.email}</p>
            </div>
            <span className="status-pill ok">{staff.status}</span>
          </section>
          <div className="staff-stat-grid">
            <div className="panel">
              <span className="eyebrow">Resident coverage</span>
              <strong>{staff.resident_count}</strong>
              <span>Active residents assigned</span>
            </div>
            <div className="panel">
              <span className="eyebrow">Care notes</span>
              <strong>{staff.note_count}</strong>
              <span>Notes written by this staff member</span>
            </div>
            <div className="panel">
              <span className="eyebrow">Profile</span>
              <strong>Active</strong>
              <span>Part of the care team</span>
            </div>
          </div>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Contribution</span>
                <h3>Staff activity</h3>
              </div>
              <span className="status-pill ok">Care documentation</span>
            </div>
            <p className="staff-profile-copy">
              This profile links staff identity to resident assignments and care
              documentation, helping the team understand who recorded each
              update.
            </p>
          </section>
        </div>
      </section>
    </main>
  );
}
