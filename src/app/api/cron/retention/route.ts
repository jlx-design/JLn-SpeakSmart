import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { deleteObjects } from "@/lib/storage";

export const maxDuration = 300;

/**
 * Daily clean-up, called by Vercel Cron with the CRON_SECRET bearer token.
 * Deletes recordings and documents older than each user's retention period,
 * plus expired rate-limit rows and old usage metadata.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  let recordings = 0;
  let documents = 0;
  const recs = await sql`
    select r.id, r.user_id, r.storage_path, r.audio_paths, r.frame_paths from recordings r join profiles p on p.id = r.user_id
    where r.created_at < now() - make_interval(days => p.retention_days) limit 500`;
  for (const r of recs) {
    const keys = [String(r.storage_path), ...((r.audio_paths as { key: string }[]) ?? []).map((a) => a.key), ...((r.frame_paths as string[]) ?? [])];
    try {
      await deleteObjects(String(r.user_id), "recordings", keys);
      await sql`delete from recordings where id = ${r.id}`;
      recordings++;
    } catch (err) {
      console.error("retention: recording", r.id, err);
    }
  }
  const docs = await sql`
    select d.id, d.user_id, d.storage_path from documents d join profiles p on p.id = d.user_id
    where d.created_at < now() - make_interval(days => p.retention_days) limit 500`;
  for (const d of docs) {
    try {
      await deleteObjects(String(d.user_id), "documents", [String(d.storage_path)]);
      await sql`delete from documents where id = ${d.id}`;
      documents++;
    } catch (err) {
      console.error("retention: document", d.id, err);
    }
  }
  // Abandoned uploads that never completed.
  const stale = await sql`select id, user_id, storage_path, audio_paths, frame_paths from recordings where status = 'uploading' and created_at < now() - interval '1 day' limit 200`;
  for (const r of stale) {
    const keys = [String(r.storage_path), ...((r.audio_paths as { key: string }[]) ?? []).map((a) => a.key), ...((r.frame_paths as string[]) ?? [])];
    await deleteObjects(String(r.user_id), "recordings", keys).catch(() => {});
    await sql`delete from recordings where id = ${r.id}`;
  }
  const staleDocs = await sql`select id, user_id, storage_path from documents where extraction_status = 'pending' and created_at < now() - interval '1 day' limit 200`;
  for (const d of staleDocs) {
    await deleteObjects(String(d.user_id), "documents", [String(d.storage_path)]).catch(() => {});
    await sql`delete from documents where id = ${d.id}`;
  }
  await sql`delete from rate_limits where window_start < now() - interval '2 days'`;
  await sql`delete from usage_events where created_at < now() - interval '400 days'`;
  await sql`delete from ai_jobs where created_at < now() - interval '180 days'`;
  return NextResponse.json({ recordings, documents, abandoned: stale.length + staleDocs.length });
}
