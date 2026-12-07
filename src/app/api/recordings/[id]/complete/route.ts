import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { logUsage } from "@/lib/dal";
import { sql } from "@/lib/db";
import { deleteObjects, objectSize } from "@/lib/storage";

/** Confirms the upload finished and records the real sizes. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid recording.");
  const rows = await sql`select * from recordings where id = ${id} and user_id = ${user.id}`;
  const rec = rows[0];
  if (!rec) throw new ApiError(404, "Recording not found.");

  const videoSize = await objectSize(user.id, "recordings", String(rec.storage_path));
  if (videoSize == null) throw new ApiError(400, "The video upload did not finish. Please try again.");

  const audio = (rec.audio_paths as { key: string; seconds: number; mime: string }[]) ?? [];
  const audioOk: typeof audio = [];
  let audioBytes = 0;
  for (const p of audio) {
    const s = await objectSize(user.id, "recordings", p.key);
    if (s != null && s <= 24 * 1024 * 1024) {
      audioOk.push(p);
      audioBytes += s;
    }
  }
  // If any audio part is missing, drop them all so transcription never skips the middle of a talk.
  const audioFinal = audioOk.length === audio.length ? audioOk : [];
  const frames = (rec.frame_paths as string[]) ?? [];
  const framesOk: string[] = [];
  const remove: string[] = audioFinal.length ? [] : audio.map((p) => p.key);
  let frameBytes = 0;
  for (const k of frames) {
    const s = await objectSize(user.id, "recordings", k);
    if (s != null && s <= 400 * 1024) {
      framesOk.push(k);
      frameBytes += s;
    } else if (s != null) remove.push(k);
  }
  if (remove.length) await deleteObjects(user.id, "recordings", remove);

  await sql`
    update recordings set status = 'uploaded', size_bytes = ${videoSize + (audioFinal.length ? audioBytes : 0) + frameBytes},
      audio_paths = ${JSON.stringify(audioFinal)}::jsonb, frame_paths = ${JSON.stringify(framesOk)}::jsonb
    where id = ${id}`;
  await sql`update preparation_sessions set status = 'ready' where id = ${rec.session_id} and status in ('draft', 'failed')`;
  await logUsage(user.id, "recording_uploaded", { bytes: videoSize, frames: framesOk.length, audio_parts: audioFinal.length });
  return NextResponse.json({ id, status: "uploaded" });
});
