import "server-only";
import { NextResponse } from "next/server";
import { getProfile, getSessionUser, type Profile, type SessionUser } from "@/lib/dal";
import { ConfigurationError } from "@/lib/db";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Signed-in, onboarded user for API routes. Throws ApiError instead of redirecting. */
export async function apiUser(): Promise<{ user: SessionUser; profile: Profile }> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Please sign in again.");
  const profile = await getProfile(user);
  if (!profile.onboarded_at) throw new ApiError(403, "Please finish setting up your profile first.");
  return { user, profile };
}

/** Wraps a route handler so errors become safe JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
      if (err instanceof ConfigurationError) return NextResponse.json({ error: err.message }, { status: 503 });
      console.error("API error", err);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    throw new ApiError(400, "Invalid request.");
  }
}

/** Consent and maintenance checks for features that record or use AI. */
export async function requireAllowed(profile: Profile, need: "recording" | "ai") {
  if (need === "recording" && !profile.recording_consent_at) throw new ApiError(403, "Recording is turned off in your privacy settings. Turn it on in Settings to record.");
  if (need === "ai" && !profile.ai_processing_consent_at) throw new ApiError(403, "AI processing is turned off in your privacy settings. Turn it on in Settings to get feedback.");
  if (profile.role !== "admin") {
    const { getSettings } = await import("@/lib/settings");
    const s = await getSettings();
    if (s.maintenance.enabled) throw new ApiError(503, s.maintenance.message || "JLn SpeakSmart is undergoing maintenance. Please try again soon.");
  }
}
