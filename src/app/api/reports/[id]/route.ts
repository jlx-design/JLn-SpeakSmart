import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { sql } from "@/lib/db";
import { failStaleJobs } from "@/lib/pipeline";

/** Progress of a report, polled by the browser. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid report.");
  await failStaleJobs(user.id);
  const rows = await sql`select id, status, stage, error_message, overall_score from evaluations where id = ${id} and user_id = ${user.id}`;
  if (!rows.length) throw new ApiError(404, "Report not found.");
  return NextResponse.json(rows[0], { headers: { "Cache-Control": "no-store" } });
});

/** Deletes a report and its practice tasks. Recordings are kept. */
export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid report.");
  const rows = await sql`delete from evaluations where id = ${id} and user_id = ${user.id} returning id`;
  if (!rows.length) throw new ApiError(404, "Report not found.");
  return NextResponse.json({ ok: true });
});
