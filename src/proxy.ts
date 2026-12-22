import { NextResponse, type NextRequest } from "next/server";

// Keep in step with SESSION_COOKIE in src/lib/auth/session.ts. The proxy only
// checks that the cookie exists; pages and API routes check the session itself.
const SESSION_COOKIE = "fff_session";

export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has(SESSION_COOKIE);
  if (request.nextUrl.pathname === "/") {
    // Signed-in people land on their dashboard; everyone else sees the welcome page.
    return signedIn ? NextResponse.redirect(new URL("/dashboard", request.url)) : NextResponse.next();
  }
  if (signedIn) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/map/:path*", "/farm/:path*", "/fields/:path*", "/planting/:path*", "/plans/:path*", "/tasks/:path*", "/grants/:path*", "/inventory/:path*", "/profile/:path*", "/herd/:path*"],
};
