"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { logUsage, rateLimit, requireOnboarded } from "@/lib/dal";
import { labelFor, INTERVIEW_TYPES } from "@/lib/options";
import { readInterview, readPresentation } from "@/lib/session-schema";
import { firstErrors, type FormState } from "@/lib/validation";
import { getSettings } from "@/lib/settings";

async function checkQuota(userId: string, planId: string): Promise<string | null> {
  const { maintenance } = await getSettings();
  if (maintenance.enabled) return maintenance.message || "New sessions are paused during maintenance. Please try again soon.";
  if (!(await rateLimit(`session:create:${userId}`, 20, 3600))) return "You're creating sessions very quickly. Please wait a little and try again.";
  const rows = await sql`
    select p.monthly_sessions,
      (select count(*)::int from preparation_sessions where user_id = ${userId} and created_at >= date_trunc('month', now())) as used
    from plans p where p.id = ${planId}`;
  const limit = rows[0]?.monthly_sessions as number | null;
  const used = Number(rows[0]?.used ?? 0);
  if (limit != null && used >= limit) return `You've used all ${limit} practice sessions included in your plan this month. Your allowance resets on the 1st.`;
  return null;
}

export async function createInterviewSession(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireOnboarded();
  const parsed = readInterview(fd);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };
  const quota = await checkQuota(user.id, profile.plan_id);
  if (quota) return { error: quota };
  const c = parsed.data;
  const title = `${labelFor(INTERVIEW_TYPES, c.interview_type)}: ${c.job_title}${c.company ? ` at ${c.company}` : ""}`.slice(0, 200);
  const rows = await sql`
    insert into preparation_sessions (user_id, session_type, title, configuration)
    values (${user.id}, 'interview', ${title}, ${JSON.stringify(c)}::jsonb) returning id`;
  await logUsage(user.id, "session_created", { session_type: "interview" });
  revalidatePath("/dashboard");
  redirect(`/sessions/${rows[0].id}?created=1`);
}

export async function createPresentationSession(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireOnboarded();
  const parsed = readPresentation(fd);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };
  const quota = await checkQuota(user.id, profile.plan_id);
  if (quota) return { error: quota };
  const c = parsed.data;
  const rows = await sql`
    insert into preparation_sessions (user_id, session_type, title, configuration)
    values (${user.id}, 'presentation', ${c.title}, ${JSON.stringify(c)}::jsonb) returning id`;
  await logUsage(user.id, "session_created", { session_type: "presentation" });
  revalidatePath("/dashboard");
  redirect(`/sessions/${rows[0].id}?created=1`);
}
