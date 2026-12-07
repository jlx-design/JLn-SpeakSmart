import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, readJson, requireAllowed } from "@/lib/api";
import { rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured, aiErrorMessage } from "@/lib/ai/client";
import { generateFollowUp } from "@/lib/ai/features";
import { ensureTranscript } from "@/lib/pipeline";

export const maxDuration = 120;

/** Transcribes the answer to a question, then adds a follow-up question after it. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "ai");
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid question.");
  if (!aiConfigured()) throw new ApiError(503, "Follow-up questions are awaiting AI configuration.");
  if (!(await rateLimit(`followup:${user.id}`, 20, 3600))) throw new ApiError(429, "Please wait a while before asking for more follow-ups.");
  const body = await readJson(req);
  const q = (await sql`select * from session_questions where id = ${id} and user_id = ${user.id}`)[0];
  if (!q) throw new ApiError(404, "Question not found.");
  if (q.is_follow_up) throw new ApiError(400, "Follow-ups can only be asked for main questions.");
  const existing = await sql`select id from session_questions where parent_question_id = ${id}`;
  if (existing.length) throw new ApiError(400, "This question already has a follow-up.");
  if (!isUuid(body.recordingId)) throw new ApiError(400, "Record an answer first.");
  const rec = (await sql`select * from recordings where id = ${body.recordingId} and question_id = ${id} and user_id = ${user.id} and status <> 'uploading'`)[0];
  if (!rec) throw new ApiError(404, "Answer not found.");
  const session = (await sql`select id, configuration from preparation_sessions where id = ${q.session_id} and user_id = ${user.id}`)[0];

  try {
    const t = await ensureTranscript(user.id, rec as never, profile.preferred_language, String(session.id));
    if (t.metrics.word_count < 8) throw new ApiError(400, "We couldn't hear enough of your answer to ask a follow-up. Try recording again.");
    const f = await generateFollowUp(user.id, String(session.id), session.configuration as Record<string, unknown>, String(q.question), t.text);
    await sql`update session_questions set position = position + 1 where session_id = ${session.id} and position > ${q.position}`;
    const rows = await sql`
      insert into session_questions (user_id, session_id, position, question, rationale, is_follow_up, parent_question_id, source)
      values (${user.id}, ${session.id}, ${Number(q.position) + 1}, ${f.question.slice(0, 600)}, ${f.rationale.slice(0, 600)}, true, ${id}, 'ai') returning id`;
    return NextResponse.json({ id: rows[0].id, question: f.question });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, aiErrorMessage(err));
  }
});
