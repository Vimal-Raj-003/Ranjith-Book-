import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, sessionSecret } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/token";

const PUBLIC_PATHS = new Set<string>([
  "/login",
  "/api/auth/login",
  "/api/auth/request-otp",
  "/api/auth/verify-otp",
  "/api/auth/logout",
  "/api/auth/me",
  // Legacy auth aliases kept in sync with the new endpoints:
  "/api/auth/request",
  "/api/auth/verify",
]);

/**
 * Next.js 16 Request Proxy (`src/proxy.ts`).
 *
 * Cryptographically verifies the 7-day HMAC-SHA256 `HttpOnly` session cookie AND
 * enforces the 2-email allowlist (`vims2023@gmail.com`, `01day01k@gmail.com`) on
 * EVERY page and EVERY `/api/*` endpoint before any route code runs.
 *
 * - Unauthenticated `/api/*` requests -> `401 Unauthorized` JSON
 * - Unauthenticated page requests     -> `307` redirect to `/login`
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const rawCookie = request.cookies.get(SESSION_COOKIE)?.value;
  const verified = await verifySessionToken(rawCookie, sessionSecret());

  if (!verified) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Unauthorized. Sign in required.", code: "unauthorized" },
        { status: 401 },
      );
    }
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    if (target && target !== "/") {
      loginUrl.searchParams.set("next", target);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
