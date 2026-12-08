import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_ACCESS_SECRET ?? "development-only-secret");

export async function middleware(request: NextRequest) {
  const token = request.cookies.get("oasis_session")?.value;
  let hasValidSession = false;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret);
      hasValidSession = Boolean(payload.id && payload.email && payload.role);
    } catch {
      hasValidSession = false;
    }
  }

  if (!hasValidSession && request.nextUrl.pathname === "/") {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("oasis_session");
    return response;
  }
  if (hasValidSession && request.nextUrl.pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (!hasValidSession && token && request.nextUrl.pathname === "/login") {
    const response = NextResponse.next();
    response.cookies.delete("oasis_session");
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login"]
};
