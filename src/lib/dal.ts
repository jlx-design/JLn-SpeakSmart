import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/db";

export type SessionUser = { id: string; name: string; email: string; emailVerified: boolean };

export type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  background: string | null;
  experience_level: string | null;
  primary_goal: string | null;
  preferred_language: string;
  intended_use: string | null;
  role: "user" | "admin";
  plan_id: string;
  onboarded_at: string | null;
  recording_consent_at: string | null;
  ai_processing_consent_at: string | null;
  training_consent: boolean;
  retention_days: number;
  created_at: string;
};

/** Reads and validates the session once per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  await connection(); // session reads are always request-time
  const { data } = await auth.getSession();
  const u = data?.user;
  if (!u?.id) return null;
  return { id: u.id, name: u.name ?? "", email: u.email ?? "", emailVerified: Boolean(u.emailVerified) };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Returns the user's profile, creating it on first access. */
export const getProfile = cache(async (user: SessionUser): Promise<Profile> => {
  const rows = await sql`
    insert into profiles (id, email, full_name)
    values (${user.id}, ${user.email}, nullif(${user.name}, ''))
    on conflict (id) do update set email = excluded.email
    returning *`;
  return rows[0] as Profile;
});

/** For app pages: signed in and onboarded. */
export async function requireOnboarded(): Promise<{ user: SessionUser; profile: Profile }> {
  const user = await requireUser();
  const profile = await getProfile(user);
  if (!profile.onboarded_at) redirect("/onboarding");
  return { user, profile };
}

export async function requireAdmin() {
  const ctx = await requireOnboarded();
  if (ctx.profile.role !== "admin") redirect("/dashboard");
  return ctx;
}

export async function logUsage(userId: string, eventType: string, metadata: Record<string, unknown> = {}) {
  try {
    await sql`insert into usage_events (user_id, event_type, metadata) values (${userId}, ${eventType}, ${JSON.stringify(metadata)}::jsonb)`;
  } catch {
    // Usage logging must never break the user flow.
  }
}

/** Fixed-window rate limit backed by Postgres. Returns false when the limit is exceeded. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await sql`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else rate_limits.window_start end
    returning count`;
  return Number(rows[0]?.count ?? 0) <= limit;
}
