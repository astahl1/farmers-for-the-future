import { NextResponse, type NextRequest } from "next/server";

// Keep in step with SESSION_COOKIE in src/lib/auth/session.ts. The proxy only
// checks that the cookie exists; pages and API routes check the session itself.
const SESSION_COOKIE = "fff_session";

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/map/:path*", "/farm/:path*", "/fields/:path*", "/planting/:path*", "/tasks/:path*"],
};
