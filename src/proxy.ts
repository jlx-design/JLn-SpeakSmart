import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";

const SESSION_COOKIE = "__Secure-neon-auth.session_token";
const THIRTY_DAYS = 60 * 60 * 24 * 30;
const guard = auth.middleware({ loginUrl: "/login" });

// Optimistic guard: unauthenticated visitors to app routes are sent to /login.
// Every page and action also verifies the session server-side (src/lib/dal.ts).
export default async function proxy(request: NextRequest) {
  // Signed-in people opening the app (or the home-screen icon) go straight to their dashboard.
  if (request.nextUrl.pathname === "/") {
    return request.cookies.get(SESSION_COOKIE)?.value
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }
  const response = await guard(request);
  // Keep the sign-in cookie persistent and sliding, so closing the app (or the
  // home-screen app on a phone) doesn't sign the person out.
  const set = response.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  let token: string | undefined;
  if (set) {
    // Refreshed by the auth server: keep its value, but make sure it has a lifetime.
    if (!/;\s*(max-age|expires)=/i.test(set)) token = decodeURIComponent(set.slice(SESSION_COOKIE.length + 1).split(";")[0]);
  } else if (response.status < 300) {
    token = request.cookies.get(SESSION_COOKIE)?.value;
  }
  if (token) response.cookies.set(SESSION_COOKIE, token, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: THIRTY_DAYS });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/practice/:path*",
    "/sessions/:path*",
    "/profile/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/reports/:path*",
    "/history/:path*",
    "/progress/:path*",
    "/plan/:path*",
    "/coach/:path*",
  ],
};
