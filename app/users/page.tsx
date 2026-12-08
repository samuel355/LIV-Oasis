import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import UserWorkspace from "./user-workspace";

export default async function UsersPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "super_admin") redirect("/");

  const [users, roles] = await Promise.all([
    getPool().query(
      `SELECT u.id, u.email, u.first_name, u.last_name,
              COALESCE(NULLIF(trim(concat_ws(' ', u.first_name, u.last_name)), ''), u.full_name) AS full_name,
              u.status, u.last_login_at, r.name AS role,
              sr.phone, sr.address
       FROM users u JOIN roles r ON r.id = u.role_id
       LEFT JOIN staff_records sr ON sr.user_id = u.id
       ORDER BY u.full_name`
    ),
    getPool().query("SELECT name FROM roles ORDER BY name")
  ]);
  const normalizedUsers = users.rows.map((user) => ({
    ...user,
    last_login_at: user.last_login_at instanceof Date
      ? user.last_login_at.toISOString()
      : user.last_login_at ? String(user.last_login_at) : null
  }));
  return <UserWorkspace initialUsers={normalizedUsers} roles={roles.rows} />;
}
