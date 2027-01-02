"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/app/components/password-input";
import ClientDate from "@/app/components/client-date";
import TableActionMenu from "@/app/components/table-action-menu";
import ConfirmDialog from "@/app/components/confirm-dialog";

type User = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  status: string;
  role: string;
  last_login_at: string | null;
  phone: string | null;
  address: string | null;
};
type Option = { name: string };

function roleLabel(role: string) {
  if (role === "staff") return "Staff";
  return role
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function UserWorkspace({
  initialUsers,
  roles,
  managerRole,
}: {
  initialUsers: User[];
  roles: Option[];
  managerRole: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetUserId, setResetUserId] = useState("");
  const [resetError, setResetError] = useState("");
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const canManageStaff = ["super_admin", "administrator"].includes(managerRole);

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/users", {
      method: editingUser ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        editingUser
          ? { ...values, userId: editingUser.id, action: "update" }
          : values,
      ),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setError(result.error ?? "Unable to create user");
    else {
      setShowForm(false);
      setEditingUser(null);
      router.refresh();
    }
    setSaving(false);
  }

  async function changeStatus(user: User) {
    setError("");
    const response = await fetch("/api/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "set_status",
        userId: user.id,
        status: user.status === "active" ? "inactive" : "active",
      }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok)
      setError(result.error ?? "Unable to update account status");
    else router.refresh();
  }

  async function deleteUser(user: User) {
    setActionError("");
    setDeletingUser(true);
    const response = await fetch("/api/users", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: user.id }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setActionError(result.error ?? "Unable to delete staff account");
    } else {
      setDeleteTarget(null);
      router.refresh();
    }
    setDeletingUser(false);
  }

  async function changeBanStatus(user: User) {
    setActionError("");
    const response = await fetch("/api/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "set_ban",
        userId: user.id,
        status: user.status === "active" ? "inactive" : "active",
      }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setActionError(result.error ?? "Unable to update ban status");
    else router.refresh();
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetError("");
    setSaving(true);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/users", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: resetUserId, password: values.password }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) setResetError(result.error ?? "Unable to reset password");
    else setResetUserId("");
    setSaving(false);
  }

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
        <nav className="nav-list">
          <a className="nav-item" href="/">
            Overview <span>⌂</span>
          </a>
          <a className="nav-item active" href="/users">
            User management <span>♙</span>
          </a>
          <a className="nav-item" href="/residents">
            Residents <span>◉</span>
          </a>
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Administration</span>
            <h1>User management</h1>
          </div>
          <a className="text-button" href="/">
            ← Back to overview
          </a>
        </header>
        <div className="page-body">
          <div className="heading-row">
            <div>
              <span className="eyebrow">Access control</span>
              <h2>Team accounts</h2>
            </div>
            <button
              className="primary-button"
              onClick={() => {
                setEditingUser(null);
                setShowForm(true);
              }}
            >
              + Add user
            </button>
          </div>
          {showForm && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setShowForm(false);
                  setEditingUser(null);
                }
              }}
            >
              <section
                className="resident-assignment-modal add-resident-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="user-form-title"
              >
                <form className="resident-form" onSubmit={saveUser}>
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">
                        {editingUser ? "Account administration" : "New account"}
                      </span>
                      <h3 id="user-form-title">
                        {editingUser ? "Edit user" : "Create user"}
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingUser(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="form-grid">
                    <label>
                      First name
                      <input
                        name="firstName"
                        defaultValue={editingUser?.first_name ?? ""}
                        required
                      />
                    </label>
                    <label>
                      Last name
                      <input
                        name="lastName"
                        defaultValue={editingUser?.last_name ?? ""}
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        name="email"
                        type="email"
                        defaultValue={editingUser?.email ?? ""}
                        required
                      />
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
                        defaultValue={editingUser?.phone ?? ""}
                        placeholder="e.g. 780-555-0142"
                      />
                    </label>
                    <label className="full-span">
                      Address
                      <input
                        name="address"
                        defaultValue={editingUser?.address ?? ""}
                        placeholder="Street, city, province"
                      />
                    </label>
                    {!editingUser && (
                      <label>
                        Temporary password
                        <PasswordInput
                          name="password"
                          minLength={8}
                          required
                        />
                      </label>
                    )}
                    <label>
                      Role
                      <select
                        name="role"
                        defaultValue={editingUser?.role ?? "staff"}
                      >
                        {roles.map((role) => (
                          <option value={role.name} key={role.name}>
                            {roleLabel(role.name)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {error && <div className="form-error">{error}</div>}
                  <div className="form-actions">
                    <button
                      type="button"
                      className="subtle-button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingUser(null);
                      }}
                    >
                      Cancel
                    </button>
                    <button className="primary-button" disabled={saving}>
                      {saving
                        ? "Saving..."
                        : editingUser
                          ? "Save changes"
                          : "Create user"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
          {resetUserId && (
            <div
              className="resident-modal-overlay"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setResetUserId("");
              }}
            >
              <section
                className="resident-assignment-modal add-resident-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="reset-password-title"
              >
                <form className="resident-form" onSubmit={resetPassword}>
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">Superadmin action</span>
                      <h3 id="reset-password-title">Set a new user password</h3>
                    </div>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setResetUserId("")}
                    >
                      Cancel
                    </button>
                  </div>
                  <PasswordInput name="password" minLength={8} required />
                  <div className="form-actions">
                    <button className="primary-button" disabled={saving}>
                      {saving ? "Saving..." : "Save password"}
                    </button>
                  </div>
                  {resetError && <div className="form-error">{resetError}</div>}
                </form>
              </section>
            </div>
          )}
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Authorized accounts</span>
                <h3>{initialUsers.length} users</h3>
              </div>
              <span className="status-pill ok">Role-based access</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Phone</th>
                    <th>Address</th>
                    <th>Role</th>
                    <th>Last login</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {initialUsers.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <strong>
                          {user.first_name} {user.last_name}
                        </strong>
                        <span className="table-sub">{user.email}</span>
                      </td>
                      <td>{user.phone || "Not recorded"}</td>
                      <td>{user.address || "Not recorded"}</td>
                      <td>{roleLabel(user.role)}</td>
                      <td>
                        {user.last_login_at ? (
                          <ClientDate value={user.last_login_at} />
                        ) : (
                          "Never"
                        )}
                      </td>
                      <td>
                        <span
                          className={`status-pill ${user.status === "active" ? "ok" : "warn"}`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td>
                        <TableActionMenu
                          actions={[
                            {
                              label: "Edit user",
                              onSelect: () => {
                                setEditingUser(user);
                                setShowForm(true);
                              },
                            },
                            {
                              label: "Reset password",
                              onSelect: () => setResetUserId(user.id),
                            },
                            {
                              label:
                                canManageStaff && user.role === "staff"
                                  ? user.status === "active"
                                    ? "Ban staff member"
                                    : "Unban staff member"
                                  : user.status === "active"
                                    ? "Deactivate user"
                                    : "Activate user",
                              onSelect: () =>
                                canManageStaff && user.role === "staff"
                                  ? void changeBanStatus(user)
                                  : void changeStatus(user),
                              danger: user.status === "active",
                            },
                            ...(canManageStaff && user.role === "staff"
                              ? [
                                  {
                                    label: "Delete staff member",
                                    onSelect: () => setDeleteTarget(user),
                                    danger: true,
                                  },
                                ]
                              : []),
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {actionError && <div className="form-error">{actionError}</div>}
          </section>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete staff account?"
        message={
          deleteTarget
            ? `${deleteTarget.full_name}'s account will be deactivated and removed from active staff management.`
            : ""
        }
        warning="This permanently removes the account from active access, anonymizes its profile, and prevents future sign-in. Historical records are retained for accountability."
        confirmLabel="Delete staff account"
        onCancel={() => {
          if (!deletingUser) setDeleteTarget(null);
        }}
        onConfirm={() => (deleteTarget ? deleteUser(deleteTarget) : undefined)}
        busy={deletingUser}
      />
    </main>
  );
}
