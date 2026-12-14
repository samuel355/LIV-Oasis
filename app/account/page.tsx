import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import ProfileForm from "./profile-form";
import PasswordChangeForm from "./password-change-form";

export default async function AccountPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await getPool().query<{
    first_name: string | null;
    last_name: string | null;
    email: string;
    phone: string | null;
    address: string | null;
  }>(
    `SELECT u.first_name, u.last_name, u.email, sr.phone, sr.address
     FROM users u
     LEFT JOIN staff_records sr ON sr.user_id = u.id
     WHERE u.id = $1`,
    [session.id],
  );
  const user = result.rows[0];
  const profile = {
    firstName: user?.first_name ?? session.fullName.split(/\s+/)[0] ?? "",
    lastName:
      user?.last_name ?? session.fullName.split(/\s+/).slice(1).join(" "),
    email: user?.email ?? session.email,
    phone: user?.phone ?? "",
    address: user?.address ?? "",
  };
  const profileName = [profile.firstName, profile.lastName]
    .filter(Boolean)
    .join(" ");
  const initials = profileName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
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
        <nav className="nav-list">
          <a className="nav-item" href="/">
            Overview <span>⌂</span>
          </a>
          <a className="nav-item active" href="/account">
            My account <span>◉</span>
          </a>
          <a className="nav-item" href="/users">
            User management <span>♙</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Account center</span>
            <h1>My profile</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body account-page">
          <section className="account-hero">
            <div className="account-avatar">{initials}</div>
            <div className="account-identity">
              <span className="eyebrow">Personal profile</span>
              <h2>{profileName}</h2>
              <p>{profile.email}</p>
            </div>
            <span className="status-pill ok">Active account</span>
          </section>
          <div className="account-grid">
            <section className="panel account-card">
              <div className="account-card-heading">
                <div>
                  <span className="eyebrow">Your details</span>
                  <h3>Contact information</h3>
                </div>
                <span className="account-card-icon">✦</span>
              </div>
              <p className="account-card-copy">
                Keep your contact details current so the care team can reach you
                when needed.
              </p>
              <ProfileForm profile={profile} />
            </section>
            <section className="panel account-card">
              <div className="account-card-heading">
                <div>
                  <span className="eyebrow">Security</span>
                  <h3>Password & access</h3>
                </div>
                <span className="account-card-icon">⌑</span>
              </div>
              <p className="account-card-copy">
                Use a unique password with at least 10 characters. Your session
                remains active after the change.
              </p>
              <PasswordChangeForm />
            </section>
          </div>
          <section className="account-access-strip">
            <div>
              <span className="eyebrow">Access level</span>
              <strong>{session.role.replaceAll("_", " ")}</strong>
            </div>
            <span>Your permissions are managed by your administrator.</span>
          </section>
        </div>
      </section>
    </main>
  );
}
