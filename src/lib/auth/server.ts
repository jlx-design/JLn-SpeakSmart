import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL ?? "https://auth-not-configured.invalid",
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET ?? "development-only-secret-not-for-production-use",
  },
  logLevel: "warn",
});

type AuthResult<T = unknown> = Promise<{ data: T | null; error: { code?: string; message?: string; status?: number } | null }>;

/** Typed view of the Email OTP plugin endpoints (verification codes and password reset). */
export const emailOtp = (auth as unknown as {
  emailOtp: {
    sendVerificationOtp(body: { email: string; type: "email-verification" | "sign-in" | "forget-password" }): AuthResult;
    verifyEmail(body: { email: string; otp: string }): AuthResult<{ token?: string | null; status?: boolean }>;
    resetPassword(body: { email: string; otp: string; password: string }): AuthResult;
  };
}).emailOtp;
