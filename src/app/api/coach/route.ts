import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, readJson, requireAllowed } from "@/lib/api";
import { logUsage, rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured, aiErrorMessage } from "@/lib/ai/client";
import { coachReply } from "@/lib/ai/features";
import { clip } from "@/lib/ai/prompts";
import type { CategoryResult, ReportFeedback } from "@/lib/rubrics";
import { cleanText } from "@/lib/validation";

export const maxDuration = 60;

function summarise(e: Record<string, unknown>, detailed: boolean) {
  const fb = (e.detailed_feedback ?? {}) as ReportFeedback;
  const cats = ((e.category_scores as CategoryResult[]) ?? []).map((c) => `${c.label ?? c.key}: ${c.assessed ? c.score : "not assessed"}`).join(", ");
  const lines = [
    `- ${e.session_type} report "${e.title}" on ${new Date(String(e.created_at)).toDateString()}: overall ${e.overall_score ?? "not scored"}. ${cats}.`,
    `  Summary: ${fb.summary ?? ""}`,
    `  Improve: ${((e.improvements as ReportFeedback["improvements"]) ?? []).map((i) => i.title).join("; ")}`,
  ];
  if (detailed) {
    lines.push(`  Detailed improvements: ${JSON.stringify(e.improvements)}`);
    if (fb.answers?.length) lines.push(`  Answers: ${JSON.stringify(fb.answers.map((a) => ({ q: a.question, feedback: a.feedback, star: a.star })))}`);
    if (e.metrics) lines.push(`  Speech metrics: ${JSON.stringify(e.metrics)}`);
  }
  return lines.join("\n");
}

export const POST = handle(async (req: Request) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "ai");
  if (!aiConfigured()) throw new ApiError(503, "The AI coach is awaiting configuration.");
  if (!(await rateLimit(`coach:${user.id}`, 40, 3600))) throw new ApiError(429, "You've sent a lot of messages this hour. Please take a short break and try again.");
  const body = await readJson(req);
  const message = cleanText(String(body.message ?? ""), 2000);
  if (message.length < 2) throw new ApiError(400, "Type a message first.");
  const reportId = isUuid(body.reportId) ? body.reportId : null;

  const [history, reports] = await Promise.all([
    sql`select role, content from coach_messages where user_id = ${user.id} order by created_at desc limit 12`,
    sql`select e.id, e.session_type, e.overall_score, e.category_scores, e.improvements, e.detailed_feedback, e.metrics, e.created_at, s.title
        from evaluations e join preparation_sessions s on s.id = e.session_id
        where e.user_id = ${user.id} and e.status = 'completed'
        order by (e.id = ${reportId}) desc, e.created_at desc limit 4`,
  ]);
  const context = [
    `Profile: experience ${profile.experience_level ?? "not given"}; goal: ${profile.primary_goal ?? "not given"}; background: ${profile.background ?? "not given"}.`,
    reports.length ? reports.map((r) => summarise(r, r.id === reportId)).join("\n") : "No reports yet.",
  ].join("\n");

  await sql`insert into coach_messages (user_id, evaluation_id, role, content) values (${user.id}, ${reportId}, 'user', ${message})`;
  try {
    const msgs = [...history.reverse().map((h) => ({ role: h.role as "user" | "assistant", content: String(h.content) })), { role: "user" as const, content: message }];
    const reply = await coachReply(user.id, msgs, clip(context, 12000));
    const text = reply || "Sorry, I couldn't think of a useful answer. Could you rephrase that?";
    await sql`insert into coach_messages (user_id, evaluation_id, role, content) values (${user.id}, ${reportId}, 'assistant', ${text})`;
    await logUsage(user.id, "coach_message");
    return NextResponse.json({ reply: text });
  } catch (err) {
    throw new ApiError(502, aiErrorMessage(err));
  }
});

export const DELETE = handle(async () => {
  const { user } = await apiUser();
  await sql`delete from coach_messages where user_id = ${user.id}`;
  return NextResponse.json({ ok: true });
});
