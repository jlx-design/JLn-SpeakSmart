import { after, NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, readJson, requireAllowed } from "@/lib/api";
import { rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured } from "@/lib/ai/client";
import { runReport } from "@/lib/pipeline";
import { ownedSession } from "@/lib/session-access";

export const maxDuration = 300;

/** Starts a report. The work continues after the response; the browser polls for progress. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "ai");
  const { id } = await ctx.params;
  const session = await ownedSession(user.id, id);
  if (!aiConfigured()) throw new ApiError(503, "AI feedback is awaiting configuration. Your recording is saved and you can generate the report once it is set up.");
  if (!(await rateLimit(`report:${user.id}`, 12, 3600))) throw new ApiError(429, "You've requested a lot of reports in the last hour. Please try again later.");
  const body = await readJson(req);

  let recordingIds: string[] = [];
  if (session.session_type === "presentation") {
    if (!isUuid(body.recordingId)) throw new ApiError(400, "Choose a recording to analyse.");
    const r = await sql`select id from recordings where id = ${body.recordingId} and session_id = ${id} and user_id = ${user.id} and status <> 'uploading'`;
    if (!r.length) throw new ApiError(404, "Recording not found.");
    recordingIds = [String(body.recordingId)];
  } else {
    // Latest finished answer for each selected question.
    const rows = await sql`
      select distinct on (r.question_id) r.id from recordings r
      join session_questions q on q.id = r.question_id and q.selected
      where r.session_id = ${id} and r.user_id = ${user.id} and r.status <> 'uploading'
      order by r.question_id, r.created_at desc`;
    recordingIds = rows.map((r) => String(r.id));
    if (!recordingIds.length) throw new ApiError(400, "Record at least one answer first.");
  }

  const running = await sql`select id from evaluations where user_id = ${user.id} and status in ('queued','running') and updated_at > now() - interval '6 minutes'`;
  if (running.length >= 2) throw new ApiError(429, "Two reports are already being prepared. Please wait for them to finish.");

  const rows = await sql`
    insert into evaluations (user_id, session_id, recording_id, session_type, status, stage, recording_ids)
    values (${user.id}, ${id}, ${session.session_type === "presentation" ? recordingIds[0] : null}, ${session.session_type}, 'queued', 'transcribing', ${JSON.stringify(recordingIds)}::jsonb)
    returning id`;
  const evaluationId = String(rows[0].id);
  after(() => runReport(evaluationId, user.id));
  return NextResponse.json({ id: evaluationId });
});
