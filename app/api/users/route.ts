import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession, getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidPhoneNumber } from "@/lib/validation";

async function requireUserManager() {
  const session = await getSession();
  if (!session)
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  if (
    !["super_admin", "administrator", "institution_admin"].includes(
      session.role,
    )
  ) {
    return {
      error: NextResponse.json(
        { error: "User management access required" },
        { status: 403 },
      ),
    };
  }
  return { session };
}

export async function GET() {
  const auth = await requireUserManager();
  if (auth.error) return auth.error;
  const tenantClause =
    auth.session.role === "institution_admin"
      ? "WHERE EXISTS (SELECT 1 FROM institution_users iu WHERE iu.user_id = u.id AND iu.institution_id IN (SELECT institution_id FROM institution_users WHERE user_id = $1 AND status = 'active') AND iu.status = 'active')"
      : "";
  const [users, roles] = await Promise.all([
    getPool().query(
      `SELECT u.id, u.email, u.first_name, u.last_name,
              COALESCE(NULLIF(trim(concat_ws(' ', u.first_name, u.last_name)), ''), u.full_name) AS full_name,
              u.status, u.last_login_at, u.created_at,
              r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       ${tenantClause ? `${tenantClause} AND u.deleted_at IS NULL` : "WHERE u.deleted_at IS NULL"}
       ORDER BY u.full_name`,
      auth.session.role === "institution_admin" ? [auth.session.id] : [],
    ),
    getPool().query("SELECT id, name FROM roles ORDER BY name"),
  ]);
  return NextResponse.json({ users: users.rows, roles: roles.rows });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["super_admin", "administrator"].includes(session.role))
    return NextResponse.json(
      { error: "Only administrators can delete staff accounts" },
      { status: 403 },
    );

  const body = (await request.json()) as { userId?: string };
  if (!body.userId)
    return NextResponse.json({ error: "User is required" }, { status: 400 });
  if (body.userId === session.id)
    return NextResponse.json(
      { error: "You cannot delete your own account" },
      { status: 400 },
    );

  const target = await getPool().query<{ role: string }>(
    `SELECT r.name AS role
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [body.userId],
  );
  if (!target.rows[0])
    return NextResponse.json({ error: "Staff account not found" }, { status: 404 });
  if (target.rows[0].role !== "staff")
    return NextResponse.json(
      { error: "Only staff accounts can be deleted here" },
      { status: 403 },
    );

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE users
       SET status = 'inactive',
           deleted_at = now(),
           email = 'deleted+' || id || '@invalid.local',
           first_name = 'Deleted',
           last_name = 'Staff',
           full_name = 'Deleted Staff',
           updated_at = now()
       WHERE id = $1`,
      [body.userId],
    );
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'deleted', 'user', $2, '{}'::jsonb)`,
      [session.id, body.userId],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Staff deletion failed", error);
    return NextResponse.json(
      { error: "Unable to delete staff account" },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}

export async function POST(request: Request) {
  const auth = await requireUserManager();
  if (auth.error) return auth.error;
  const body = (await request.json()) as {
    email?: string;
    firstName?: string;
    lastName?: string;
    password?: string;
    role?: string;
    phone?: string;
    address?: string;
  };
  const email = body.email?.trim().toLowerCase();
  const firstName = body.firstName?.trim();
  const lastName = body.lastName?.trim();
  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  if (!email || !firstName || !lastName || !body.password || !body.role) {
    return NextResponse.json(
      {
        error: "First name, last name, email, password, and role are required",
      },
      { status: 400 },
    );
  }
  if (
    auth.session.role === "institution_admin" &&
    ["super_admin", "administrator"].includes(body.role)
  ) {
    return NextResponse.json(
      {
        error:
          "Institution administrators cannot create platform administrator accounts",
      },
      { status: 403 },
    );
  }

  if (body.password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }
  if (!isValidPhoneNumber(body.phone)) {
    return NextResponse.json(
      { error: "Phone number must contain 10 to 15 digits and no letters" },
      { status: 400 },
    );
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const role = await client.query<{ id: string }>(
      "SELECT id FROM roles WHERE name = $1",
      [body.role],
    );
    if (!role.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    const user = await client.query<{ id: string }>(
      `INSERT INTO users (email, first_name, last_name, full_name, password_hash, role_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        email,
        firstName,
        lastName,
        fullName,
        await hash(body.password, 12),
        role.rows[0].id,
      ],
    );
    if (body.role === "staff") {
      await client.query(
        `INSERT INTO staff_records (user_id, phone, address)
         VALUES ($1, NULLIF($2, ''), NULLIF($3, ''))
         ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, address = EXCLUDED.address`,
        [user.rows[0].id, body.phone?.trim() ?? "", body.address?.trim() ?? ""],
      );
    }
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'created', 'user', $2, $3::jsonb)`,
      [
        auth.session.id,
        user.rows[0].id,
        JSON.stringify({ email, role: body.role }),
      ],
    );
    if (auth.session.role === "institution_admin") {
      await client.query(
        `INSERT INTO institution_users (institution_id, user_id)
         SELECT institution_id, $1 FROM institution_users
         WHERE user_id = $2 AND status = 'active'
         ON CONFLICT DO NOTHING`,
        [user.rows[0].id, auth.session.id],
      );
    }
    await client.query("COMMIT");
    return NextResponse.json({ id: user.rows[0].id }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return NextResponse.json(
        { error: "That email is already in use" },
        { status: 409 },
      );
    }
    console.error("User creation failed", error);
    return NextResponse.json(
      { error: "Unable to create user" },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}

export async function PATCH(request: Request) {
  const auth = await requireUserManager();
  if (auth.error) return auth.error;
  const body = (await request.json()) as {
    action?: "reset_password" | "update" | "set_status" | "set_ban";
    userId?: string;
    password?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
    phone?: string;
    address?: string;
    status?: string;
  };
  if (!body.userId)
    return NextResponse.json({ error: "User is required" }, { status: 400 });
  if (auth.session.role === "institution_admin") {
    const membership = await getPool().query(
      `SELECT 1 FROM institution_users target
       WHERE target.user_id = $1 AND target.status = 'active'
         AND target.institution_id IN (
           SELECT institution_id FROM institution_users WHERE user_id = $2 AND status = 'active'
         )`,
      [body.userId, auth.session.id],
    );
    if (!membership.rowCount)
      return NextResponse.json(
        { error: "User is outside your institution" },
        { status: 403 },
      );
    if (body.role && ["super_admin", "administrator"].includes(body.role)) {
      return NextResponse.json(
        {
          error:
            "Institution administrators cannot assign platform administrator roles",
        },
        { status: 403 },
      );
    }
  }

  if (body.action === "set_ban") {
    if (!["super_admin", "administrator"].includes(auth.session.role))
      return NextResponse.json(
        { error: "Only administrators can ban staff accounts" },
        { status: 403 },
      );
    const target = await getPool().query<{ role: string }>(
      `SELECT r.name AS role FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [body.userId],
    );
    if (!target.rows[0] || target.rows[0].role !== "staff")
      return NextResponse.json(
        { error: "Only staff accounts can be banned" },
        { status: 403 },
      );
    if (body.userId === auth.session.id)
      return NextResponse.json(
        { error: "You cannot ban your own account" },
        { status: 400 },
      );
    if (!["active", "inactive"].includes(body.status ?? ""))
      return NextResponse.json({ error: "Invalid ban status" }, { status: 400 });
    await getPool().query(
      "UPDATE users SET status = $1, updated_at = now() WHERE id = $2",
      [body.status, body.userId],
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, 'user', $3, '{}'::jsonb)`,
      [auth.session.id, body.status === "active" ? "unbanned" : "banned", body.userId],
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "set_status") {
    if (!["active", "inactive"].includes(body.status ?? "")) {
      return NextResponse.json(
        { error: "Invalid account status" },
        { status: 400 },
      );
    }
    if (body.userId === auth.session.id && body.status === "inactive") {
      return NextResponse.json(
        { error: "You cannot deactivate your own account" },
        { status: 400 },
      );
    }
    await getPool().query(
      "UPDATE users SET status = $1, updated_at = now() WHERE id = $2",
      [body.status, body.userId],
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, 'user', $3, '{}'::jsonb)`,
      [
        auth.session.id,
        body.status === "active" ? "activated" : "deactivated",
        body.userId,
      ],
    );
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update") {
    const firstName = body.firstName?.trim();
    const lastName = body.lastName?.trim();
    const email = body.email?.trim().toLowerCase();
    if (!firstName || !lastName || !email || !body.role) {
      return NextResponse.json(
        { error: "First name, last name, email, and role are required" },
        { status: 400 },
      );
    }
    if (!isValidPhoneNumber(body.phone)) {
      return NextResponse.json(
        { error: "Phone number must contain 10 to 15 digits and no letters" },
        { status: 400 },
      );
    }
    const role = await getPool().query<{ id: string }>(
      "SELECT id FROM roles WHERE name = $1",
      [body.role],
    );
    if (!role.rows[0])
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    const fullName = `${firstName} ${lastName}`;
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `UPDATE users
         SET first_name = $1, last_name = $2, full_name = $3, email = $4, role_id = $5, updated_at = now()
         WHERE id = $6`,
        [firstName, lastName, fullName, email, role.rows[0].id, body.userId],
      );
      await client.query(
        `INSERT INTO staff_records (user_id, phone, address)
         VALUES ($1, NULLIF($2, ''), NULLIF($3, ''))
         ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, address = EXCLUDED.address`,
        [body.userId, body.phone?.trim() ?? "", body.address?.trim() ?? ""],
      );
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'updated', 'user', $2, $3::jsonb)`,
        [
          auth.session.id,
          body.userId,
          JSON.stringify({
            fields: ["name", "email", "role", "phone", "address"],
          }),
        ],
      );
      await client.query("COMMIT");
      if (body.userId === auth.session.id) {
        await createSession({
          id: auth.session.id,
          email,
          fullName,
          role: body.role,
        });
      }
      return NextResponse.json({ ok: true });
    } catch (error) {
      await client.query("ROLLBACK");
      if (error instanceof Error && "code" in error && error.code === "23505") {
        return NextResponse.json(
          { error: "That email is already in use" },
          { status: 409 },
        );
      }
      console.error("User update failed", error);
      return NextResponse.json(
        { error: "Unable to update user" },
        { status: 500 },
      );
    } finally {
      client.release();
    }
  }

  if (!body.password || body.password.length < 8) {
    return NextResponse.json(
      { error: "A password of at least 8 characters is required" },
      { status: 400 },
    );
  }
  const result = await getPool().query(
    "UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2 RETURNING id",
    [await hash(body.password, 12), body.userId],
  );
  if (!result.rowCount)
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  await getPool().query(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, 'password_reset', 'user', $2, '{}'::jsonb)`,
    [auth.session.id, body.userId],
  );
  return NextResponse.json({ ok: true });
}
