import { auth } from "@/lib/auth/server";

// Optimistic guard: unauthenticated visitors to app routes are sent to /login.
// Every page and action also verifies the session server-side (src/lib/dal.ts).
export default auth.middleware({ loginUrl: "/login" });

export const config = {
  matcher: [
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
