import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { sql } from "@/lib/db";
import { deleteObjects } from "@/lib/storage";

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid recording.");
  const rows = await sql`delete from recordings where id = ${id} and user_id = ${user.id} returning storage_path, audio_paths, frame_paths`;
  if (!rows.length) throw new ApiError(404, "Recording not found.");
  const r = rows[0];
  const keys = [String(r.storage_path), ...((r.audio_paths as { key: string }[]) ?? []).map((p) => p.key), ...((r.frame_paths as string[]) ?? [])];
  await deleteObjects(user.id, "recordings", keys);
  return NextResponse.json({ ok: true });
});
