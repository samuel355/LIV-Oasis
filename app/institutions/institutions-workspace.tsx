"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DatePicker from "@/app/components/date-picker";

export default function InstitutionsWorkspace({
  canCreate,
}: {
  canCreate: boolean;
}) {
  const router = useRouter();
  const [institutions, setInstitutions] = useState<
    {
      id: string;
      name: string;
      slug: string;
      subscription_plan: string;
      subscription_status: string;
      user_count: number;
      facility_count: number;
    }[]
  >([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/institutions")
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ institutions: typeof institutions }>)
          : { institutions: [] },
      )
      .then((result) => setInstitutions(result.institutions))
      .catch(() => setError("Unable to load institutions"));
  }, []);

  async function createInstitution(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/institutions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        Object.fromEntries(new FormData(event.currentTarget).entries()),
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to create institution");
    else {
      setShowForm(false);
      router.refresh();
    }
    setSaving(false);
  }

  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Platform administration</span>
            <h1>Institutions</h1>
          </div>
          {canCreate && (
            <button
              className="primary-button"
              onClick={() => setShowForm(true)}
            >
              + Add institution
            </button>
          )}
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">LIV Oasis platform</span>
              <h2>Tenant organisations</h2>
            </div>
            <span className="status-pill ok">Multi-tenant foundation</span>
          </div>
          <p className="page-intro">
            Review institution details, subscription terms, administrators, and
            facilities across the LIV Oasis platform.
          </p>
          <section className="panel institution-intro">
            <div>
              <strong>How this works</strong>
              <p>
                Each institution receives its own administration boundary. Its
                administrator manages residents, staff, care records,
                medication, incidents, policies, and reports for that
                institution.
              </p>
            </div>
            <div className="institution-flow">
              <span>1. Create institution</span>
              <span>2. Set subscription</span>
              <span>3. Issue admin login</span>
            </div>
          </section>
          <section className="institution-grid">
            {institutions.map((institution) => (
              <article className="panel institution-card" key={institution.id}>
                <div className="institution-card-head">
                  <div>
                    <span className="eyebrow">{institution.slug}</span>
                    <h3>{institution.name}</h3>
                  </div>
                  <span className="status-pill ok">
                    {institution.subscription_status}
                  </span>
                </div>
                <div className="institution-card-meta">
                  <span>{institution.subscription_plan} subscription</span>
                  <span>{institution.user_count} users</span>
                  <span>{institution.facility_count} facilities</span>
                </div>
              </article>
            ))}
          </section>
        </div>
      </section>
      {canCreate && showForm && (
        <div
          className="resident-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <section
            className="resident-assignment-modal add-resident-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">New tenant</span>
                <h3>Create institution</h3>
              </div>
              <button
                className="icon-close"
                type="button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>
            <form className="resident-form" onSubmit={createInstitution}>
              <div className="form-grid">
                <label>
                  Institution name
                  <input name="name" required />
                </label>
                <label>
                  Platform slug
                  <input name="slug" required />
                </label>
                <label>
                  Legal name
                  <input name="legalName" />
                </label>
                <label>
                  Institution email
                  <input name="email" type="email" />
                </label>
                <label>
                  Phone
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    pattern="[0-9+(). -]+"
                    minLength={10}
                    onChange={(event) => {
                      event.currentTarget.value =
                        event.currentTarget.value.replace(
                          /[^0-9+().\s-]/g,
                          "",
                        );
                    }}
                  />
                </label>
                <label>
                  Address
                  <input name="address" />
                </label>
                <label>
                  Subscription plan
                  <select name="subscriptionPlan" defaultValue="annual">
                    <option value="annual">Annual</option>
                    <option value="custom">Custom term</option>
                    <option value="trial">Trial</option>
                  </select>
                </label>
                <label>
                  Subscription starts
                  <DatePicker
                    name="subscriptionStartsOn"
                    ariaLabel="Choose subscription start date"
                  />
                </label>
                <label>
                  Subscription ends
                  <DatePicker
                    name="subscriptionEndsOn"
                    ariaLabel="Choose subscription end date"
                  />
                </label>
                <div className="full-span institution-admin-heading">
                  <span className="eyebrow">
                    Institution administrator login
                  </span>
                  <strong>
                    These credentials will be provided to the institution.
                  </strong>
                </div>
                <label>
                  Admin first name
                  <input name="adminFirstName" required />
                </label>
                <label>
                  Admin last name
                  <input name="adminLastName" required />
                </label>
                <label>
                  Admin email
                  <input name="adminEmail" type="email" required />
                </label>
                <label>
                  Temporary password
                  <input
                    name="adminPassword"
                    type="password"
                    minLength={10}
                    required
                  />
                </label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="form-actions">
                <button
                  type="button"
                  className="subtle-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving ? "Creating..." : "Create institution"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
