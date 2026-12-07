import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, requireAllowed } from "@/lib/api";
import { logUsage, rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured, aiErrorMessage } from "@/lib/ai/client";
import { analyseOutline } from "@/lib/ai/features";
import { ownedSession } from "@/lib/session-access";

export const maxDuration = 120;

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "ai");
  const { id } = await ctx.params;
  const session = await ownedSession(user.id, id);
  if (session.session_type !== "presentation") throw new ApiError(400, "Outline review is for presentation sessions.");
  if (!aiConfigured()) throw new ApiError(503, "Outline review is awaiting AI configuration.");
  if (!(await rateLimit(`outline:${user.id}`, 10, 3600))) throw new ApiError(429, "Please wait a while before reviewing again.");
  try {
    const analysis = await analyseOutline(user.id, session);
    await sql`
      update preparation_sessions set workspace = workspace || jsonb_build_object('outline', ${JSON.stringify({ ...analysis, created_at: new Date().toISOString() })}::jsonb),
        status = case when status = 'draft' then 'ready'::session_status else status end
      where id = ${id} and user_id = ${user.id}`;
    await logUsage(user.id, "outline_reviewed");
    return NextResponse.json({ ok: true });
  } catch (err) {
    throw new ApiError(502, aiErrorMessage(err));
  }
});
