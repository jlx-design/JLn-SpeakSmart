import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, readJson, requireAllowed } from "@/lib/api";
import { logUsage, rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured, aiErrorMessage } from "@/lib/ai/client";
import { generateQuestions } from "@/lib/ai/features";
import { bankQuestions } from "@/lib/question-bank";
import { ownedSession } from "@/lib/session-access";

export const maxDuration = 120;

/** Creates a fresh question set. Questions that already have answers are kept. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, profile } = await apiUser();
  const { id } = await ctx.params;
  const session = await ownedSession(user.id, id);
  if (session.session_type !== "interview") throw new ApiError(400, "Questions are for interview sessions.");
  const body = await readJson(req);
  const c = session.configuration;
  const minutes = Number(c.duration_minutes ?? 20);
  const count = Math.max(4, Math.min(12, Math.round(minutes / 3)));

  let items: { question: string; rationale: string; source: "ai" | "bank" }[];
  if (body.mode === "ai") {
    await requireAllowed(profile, "ai");
    if (!aiConfigured()) throw new ApiError(503, "AI questions are awaiting configuration. Use the standard question set for now.");
    if (!(await rateLimit(`questions:${user.id}`, 10, 3600))) throw new ApiError(429, "You've generated a lot of question sets recently. Please try again later.");
    try {
      const qs = await generateQuestions(user.id, session, count);
      items = qs.map((q) => ({ question: q.question.slice(0, 600), rationale: `${q.category ? `${q.category}: ` : ""}${q.rationale}`.slice(0, 600), source: "ai" }));
    } catch (err) {
      throw new ApiError(502, aiErrorMessage(err));
    }
  } else {
    items = bankQuestions(String(c.interview_type ?? "general"), String(c.job_title ?? ""), count).map((q) => ({ question: q, rationale: "", source: "bank" }));
  }
  if (!items.length) throw new ApiError(502, "No questions were generated. Please try again.");

  await sql`
    delete from session_questions q where q.session_id = ${id} and q.user_id = ${user.id} and q.source <> 'user'
      and not exists (select 1 from recordings r where r.question_id = q.id)`;
  const maxRow = await sql`select coalesce(max(position), 0) as p from session_questions where session_id = ${id}`;
  let pos = Number(maxRow[0].p);
  for (const q of items) {
    pos += 1;
    await sql`insert into session_questions (user_id, session_id, position, question, rationale, source) values (${user.id}, ${id}, ${pos}, ${q.question}, ${q.rationale || null}, ${q.source})`;
  }
  await sql`update preparation_sessions set status = 'ready' where id = ${id} and status = 'draft'`;
  await logUsage(user.id, "questions_generated", { mode: body.mode === "ai" ? "ai" : "bank", count: items.length });
  return NextResponse.json({ count: items.length });
});
