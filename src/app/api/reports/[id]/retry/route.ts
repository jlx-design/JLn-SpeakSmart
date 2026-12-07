import { after, NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, requireAllowed } from "@/lib/api";
import { rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured } from "@/lib/ai/client";
import { failStaleJobs, runReport } from "@/lib/pipeline";

export const maxDuration = 300;

/** Retries a failed report. Finished steps (such as transcripts) are reused. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "ai");
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid report.");
  if (!aiConfigured()) throw new ApiError(503, "AI feedback is awaiting configuration.");
  if (!(await rateLimit(`report:${user.id}`, 12, 3600))) throw new ApiError(429, "Too many attempts. Please try again later.");
  await failStaleJobs(user.id);
  const rows = await sql`
    update evaluations set status = 'queued', error_message = null
    where id = ${id} and user_id = ${user.id} and status = 'failed' and attempts < 6 returning id`;
  if (!rows.length) throw new ApiError(400, "This report can't be retried. Start a new report instead.");
  after(() => runReport(id, user.id));
  return NextResponse.json({ id });
});
