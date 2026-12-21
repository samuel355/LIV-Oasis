import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidPhoneNumber } from "@/lib/validation";

async function requirePlatformAdmin() {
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
        { error: "Institution administration access required" },
        { status: 403 },
      ),
    };
  }
  return { session };
}

export async function GET() {
  const auth = await requirePlatformAdmin();
  if (auth.error) return auth.error;
  const result = await getPool().query(
    `SELECT i.id, i.name, i.slug, i.legal_name, i.phone, i.email, i.address,
            i.status, i.subscription_plan, i.subscription_status,
            i.subscription_starts_on, i.subscription_ends_on,
            COUNT(DISTINCT iu.user_id)::int AS user_count,
            COUNT(DISTINCT f.id)::int AS facility_count
     FROM institutions i
     LEFT JOIN institution_users iu ON iu.institution_id = i.id AND iu.status = 'active'
     LEFT JOIN facilities f ON f.institution_id = i.id
     ${auth.session.role === "institution_admin" ? "WHERE EXISTS (SELECT 1 FROM institution_users viewer_iu WHERE viewer_iu.institution_id = i.id AND viewer_iu.user_id = $1 AND viewer_iu.status = 'active')" : ""}
     GROUP BY i.id
     ORDER BY i.name`,
    auth.session.role === "institution_admin" ? [auth.session.id] : [],
  );
  return NextResponse.json({ institutions: result.rows });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if (auth.error) return auth.error;
  if (auth.session.role !== "super_admin") {
    return NextResponse.json(
      { error: "Super administrator access required" },
      { status: 403 },
    );
  }
  const body = (await request.json()) as {
    name?: string;
    legalName?: string;
    slug?: string;
    phone?: string;
    email?: string;
    address?: string;
    subscriptionPlan?: string;
    subscriptionStartsOn?: string;
    subscriptionEndsOn?: string;
    adminFirstName?: string;
    adminLastName?: string;
    adminEmail?: string;
    adminPassword?: string;
  };
  const name = body.name?.trim();
  const slug = body.slug
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const adminFirstName = body.adminFirstName?.trim();
  const adminLastName = body.adminLastName?.trim();
  const adminEmail = body.adminEmail?.trim().toLowerCase();
  if (
    !name ||
    !slug ||
    !adminFirstName ||
    !adminLastName ||
    !adminEmail ||
    !body.adminPassword
  ) {
    return NextResponse.json(
      {
        error:
          "Institution name, slug, administrator name, email, and password are required",
      },
      { status: 400 },
    );
  }
  if (body.adminPassword.length < 8) {
    return NextResponse.json(
      { error: "Administrator password must be at least 8 characters" },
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
      "SELECT id FROM roles WHERE name = 'institution_admin'",
    );
    if (!role.rows[0])
      throw new Error("Institution administrator role is not configured");
    const institution = await client.query<{ id: string }>(
      `INSERT INTO institutions (
        name, slug, legal_name, phone, email, address, subscription_plan,
        subscription_status, subscription_starts_on, subscription_ends_on, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', NULLIF($8, '')::date, NULLIF($9, '')::date, $10)
       RETURNING id`,
      [
        name,
        slug,
        body.legalName?.trim() || "",
        body.phone?.trim() || "",
        body.email?.trim().toLowerCase() || "",
        body.address?.trim() || "",
        body.subscriptionPlan?.trim() || "annual",
        body.subscriptionStartsOn || "",
        body.subscriptionEndsOn || "",
        auth.session.id,
      ],
    );
    const fullName = `${adminFirstName} ${adminLastName}`;
    const user = await client.query<{ id: string }>(
      `INSERT INTO users (email, first_name, last_name, full_name, password_hash, role_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        adminEmail,
        adminFirstName,
        adminLastName,
        fullName,
        await hash(body.adminPassword, 12),
        role.rows[0].id,
      ],
    );
    await client.query(
      "INSERT INTO institution_users (institution_id, user_id) VALUES ($1, $2)",
      [institution.rows[0].id, user.rows[0].id],
    );
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'created', 'institution', $2, $3::jsonb)`,
      [
        auth.session.id,
        institution.rows[0].id,
        JSON.stringify({ adminUserId: user.rows[0].id, adminEmail }),
      ],
    );
    await client.query("COMMIT");
    return NextResponse.json(
      { id: institution.rows[0].id, adminUserId: user.rows[0].id },
      { status: 201 },
    );
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return NextResponse.json(
        { error: "Institution slug or administrator email is already in use" },
        { status: 409 },
      );
    }
    console.error("Institution creation failed", error);
    return NextResponse.json(
      { error: "Unable to create institution" },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}
