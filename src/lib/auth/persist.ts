import "server-only";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "__Secure-neon-auth.session_token";
/** How long the browser keeps the sign-in. The server still enforces session expiry. */
export const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/**
 * Makes the sign-in cookie persistent. Without an explicit lifetime, phones
 * (especially apps saved to the home screen) drop the cookie when the app is
 * closed, which signs the person out every time.
 */
export async function persistSessionCookie() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE);
  if (!token?.value) return;
  store.set(SESSION_COOKIE, token.value, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: SESSION_COOKIE_MAX_AGE });
}
