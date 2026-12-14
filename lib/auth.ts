import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { getPool } from "@/lib/db";

const SESSION_COOKIE = "oasis_session";
const secret = new TextEncoder().encode(
  process.env.JWT_ACCESS_SECRET ?? "development-only-secret",
);
const secureCookies = process.env.SECURE_COOKIES === "true";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  institutionId?: string | null;
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_ACCESS_EXPIRES_IN ?? "8h")
    .sign(secret);

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies,
    maxAge: 60 * 60 * 8,
    path: "/",
  });
}

export function clearSession() {
  cookies().set(SESSION_COOKIE, "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.id || !payload.email || !payload.fullName || !payload.role)
      return null;
    return {
      id: String(payload.id),
      email: String(payload.email),
      fullName: String(payload.fullName),
      role: String(payload.role),
      institutionId: payload.institutionId
        ? String(payload.institutionId)
        : null,
    };
  } catch {
    return null;
  }
}

export async function getUserPermissions(userId: string) {
  const result = await getPool().query<{ name: string }>(
    `SELECT p.name
     FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN users u ON u.role_id = rp.role_id
     WHERE u.id = $1`,
    [userId],
  );
  return result.rows.map((row) => row.name);
}
