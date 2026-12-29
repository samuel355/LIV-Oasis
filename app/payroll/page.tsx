import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function PayrollPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">LIV Oasis</span>
            <h1>Payroll</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <section className="panel empty-state">
            <span className="eyebrow">Coming soon</span>
            <h2>Payroll page will be updated soon</h2>
            <p>
              Payroll tools are being prepared for the LIV staff team.
            </p>
          </section>
        </div>
      </section>
    </main>
  );
}
