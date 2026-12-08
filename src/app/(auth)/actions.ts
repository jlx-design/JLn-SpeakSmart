"use server";

import { redirect } from "next/navigation";
import { persistSessionCookie } from "@/lib/auth/persist";
import { z } from "zod";
import { auth, emailOtp } from "@/lib/auth/server";
import { rateLimit } from "@/lib/dal";
import { clientIp } from "@/lib/request";
import { cleanText, emailSchema, firstErrors, otpSchema, passwordSchema, type FormState } from "@/lib/validation";

type AuthErr = { code?: string; message?: string; status?: number } | null | undefined;

function friendly(error: AuthErr, fallback: string): string {
  const code = (error?.code ?? "").toLowerCase();
  if (code.includes("invalid_credentials") || code.includes("invalid_email_or_password")) return "Wrong email or password.";
  if (code.includes("user_already_exists") || code.includes("email_exists")) return "An account with this email already exists. Try logging in instead.";
  if (code.includes("weak_password") || code.includes("password_too_short")) return "Choose a stronger password.";
  if (code.includes("rate_limit") || error?.status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (code.includes("invalid_otp") || code.includes("otp")) return "That code is invalid or has expired. Request a new one.";
  if (code.startsWith("network_")) return "We couldn't reach the sign-in service. Please try again shortly.";
  return fallback;
}

function isUnverified(error: AuthErr) {
  const code = (error?.code ?? "").toLowerCase();
  return code.includes("email_not_confirmed") || code.includes("email_not_verified");
}

async function guard(action: string, limit = 10): Promise<string | null> {
  try {
    const ok = await rateLimit(`auth:${action}:${await clientIp()}`, limit, 600);
    return ok ? null : "Too many attempts. Please wait a few minutes and try again.";
  } catch {
    return null; // never lock users out because the limiter is unavailable
  }
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: emailSchema,
  password: passwordSchema,
  terms: z.literal("on", { message: "Please accept the terms and privacy policy." }),
});

export async function signUpAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    name: cleanText(formData.get("name"), 120),
    email: formData.get("email"),
    password: formData.get("password"),
    terms: formData.get("terms"),
  });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), email: String(formData.get("email") ?? "") };
  const limited = await guard("signup", 5);
  if (limited) return { error: limited };

  const { email, name, password } = parsed.data;
  const { error } = await auth.signUp.email({ email, name, password });
  if (error) return { error: friendly(error, "We couldn't create your account. Please try again."), email };
  redirect(`/verify-email?email=${encodeURIComponent(email)}`);
}

const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.").max(128) });

export async function signInAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), email: String(formData.get("email") ?? "") };
  const limited = await guard("signin", 10);
  if (limited) return { error: limited };

  const { email, password } = parsed.data;
  const { error } = await auth.signIn.email({ email, password, rememberMe: true });
  if (error) {
    if (isUnverified(error)) redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
    return { error: friendly(error, "We couldn't log you in. Please try again."), email };
  }
  await persistSessionCookie();
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function verifyEmailAction(_: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const otp = otpSchema.safeParse(formData.get("otp"));
  if (!email.success) return { error: "Your email address is missing. Please sign up again." };
  if (!otp.success) return { fieldErrors: { otp: otp.error.issues[0].message }, email: email.data };
  const limited = await guard("verify", 10);
  if (limited) return { error: limited, email: email.data };

  const { data, error } = await emailOtp.verifyEmail({ email: email.data, otp: otp.data });
  if (error) return { error: friendly(error, "That code didn't work. Please try again."), email: email.data };
  if (data?.token) {
    await persistSessionCookie();
    redirect("/onboarding");
  }
  redirect(`/login?verified=1&email=${encodeURIComponent(email.data)}`);
}

export async function resendVerificationAction(_: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const limited = await guard("resend", 3);
  if (limited) return { error: limited, email: email.data };
  const { error } = await emailOtp.sendVerificationOtp({ email: email.data, type: "email-verification" });
  if (error) return { error: friendly(error, "We couldn't send a new code. Please try again."), email: email.data };
  return { message: "A new code is on its way. It expires in 15 minutes.", email: email.data };
}

export async function requestResetAction(_: FormState, formData: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { fieldErrors: { email: email.error.issues[0].message } };
  const limited = await guard("reset-request", 3);
  if (limited) return { error: limited };
  // Do not reveal whether an account exists.
  await emailOtp.sendVerificationOtp({ email: email.data, type: "forget-password" });
  return { message: "If an account exists for this email, we've sent a 6-digit reset code.", email: email.data };
}

const resetSchema = z.object({ email: emailSchema, otp: otpSchema, password: passwordSchema });

export async function resetPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({
    email: formData.get("email"),
    otp: formData.get("otp"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error), email, message: "sent" };
  if (formData.get("password") !== formData.get("confirm"))
    return { fieldErrors: { confirm: "Passwords don't match." }, email, message: "sent" };
  const limited = await guard("reset", 10);
  if (limited) return { error: limited, email, message: "sent" };

  const { error } = await emailOtp.resetPassword(parsed.data);
  if (error) return { error: friendly(error, "We couldn't reset your password. Please try again."), email, message: "sent" };
  redirect(`/login?reset=1&email=${encodeURIComponent(parsed.data.email)}`);
}

export async function signOutAction() {
  await auth.signOut();
  redirect("/");
}
