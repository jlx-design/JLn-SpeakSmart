import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, isUuid, readJson, requireAllowed } from "@/lib/api";
import { logUsage, rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { AUDIO_MIME, VIDEO_MIME } from "@/lib/files";
import { getPlan, getSettings, storageUsedBytes } from "@/lib/settings";
import { signedUploadUrl, userKey } from "@/lib/storage";

const MAX_AUDIO_PART = 24 * 1024 * 1024;
const MAX_FRAME = 400 * 1024;

function videoExt(mime: string) {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("quicktime")) return "mov";
  if (mime.includes("ogg")) return "ogv";
  if (mime.includes("matroska")) return "mkv";
  return "webm";
}

/** Reserves a recording and returns short-lived upload URLs for the video, audio parts and frames. */
export const POST = handle(async (req: Request) => {
  const { user, profile } = await apiUser();
  await requireAllowed(profile, "recording");
  const body = await readJson(req);
  if (!(await rateLimit(`rec-upload:${user.id}`, 40, 3600))) throw new ApiError(429, "Too many uploads. Please wait a while and try again.");

  const sessionId = body.sessionId;
  if (!isUuid(sessionId)) throw new ApiError(400, "Invalid session.");
  const sessions = await sql`select id, session_type from preparation_sessions where id = ${sessionId} and user_id = ${user.id}`;
  if (!sessions.length) throw new ApiError(404, "Session not found.");

  let questionId: string | null = null;
  if (body.questionId != null) {
    if (!isUuid(body.questionId)) throw new ApiError(400, "Invalid question.");
    const q = await sql`select id from session_questions where id = ${body.questionId} and session_id = ${sessionId} and user_id = ${user.id}`;
    if (!q.length) throw new ApiError(404, "Question not found.");
    questionId = String(body.questionId);
  }

  const source = body.source === "upload" ? "upload" : "studio";
  const video = (body.video ?? {}) as { mime?: string; size?: number };
  const mime = String(video.mime ?? "").split(";")[0].toLowerCase();
  const size = Number(video.size);
  if (!VIDEO_MIME.test(mime) && !AUDIO_MIME.test(mime)) throw new ApiError(400, "Upload a video file such as MP4, MOV or WebM.");
  const settings = await getSettings();
  if (!Number.isFinite(size) || size <= 0) throw new ApiError(400, "The recording is empty.");
  if (size > settings.uploads.max_recording_mb * 1024 * 1024) throw new ApiError(400, `Recordings can be up to ${settings.uploads.max_recording_mb} MB.`);

  const plan = await getPlan(profile.plan_id);
  const duration = Number(body.duration);
  if (Number.isFinite(duration) && duration > plan.max_recording_minutes * 60 + 30) {
    throw new ApiError(400, `Your plan allows recordings of up to ${plan.max_recording_minutes} minutes.`);
  }

  const audio = (Array.isArray(body.audio) ? body.audio : []) as { mime?: string; size?: number; seconds?: number }[];
  if (audio.length > 24) throw new ApiError(400, "Too many audio parts.");
  for (const a of audio) {
    if (!AUDIO_MIME.test(String(a.mime ?? "").split(";")[0]) || !(Number(a.size) > 0) || Number(a.size) > MAX_AUDIO_PART) throw new ApiError(400, "Invalid audio part.");
  }
  const frameCount = Math.max(0, Math.min(12, Number(body.frames) || 0));
  const total = size + audio.reduce((a, p) => a + Number(p.size), 0) + frameCount * MAX_FRAME;
  if ((await storageUsedBytes(user.id)) + total > plan.storage_mb * 1024 * 1024) {
    throw new ApiError(400, "You have reached your storage allowance. Delete older recordings to free space.");
  }

  const rid = crypto.randomUUID();
  const base = ["sessions", sessionId, "recordings", rid];
  const videoKey = userKey(user.id, ...base, `video.${videoExt(mime)}`);
  const audioParts = audio.map((a, i) => ({
    key: userKey(user.id, ...base, `audio-${i}.${String(a.mime).includes("wav") ? "wav" : "webm"}`),
    seconds: Math.max(0, Number(a.seconds) || 0),
    mime: String(a.mime).split(";")[0],
  }));
  const frameKeys = Array.from({ length: frameCount }, (_, i) => userKey(user.id, ...base, `frame-${i}.jpg`));

  await sql`
    insert into recordings (id, user_id, session_id, question_id, storage_path, mime_type, size_bytes, duration, status, audio_paths, frame_paths, source)
    values (${rid}, ${user.id}, ${sessionId}, ${questionId}, ${videoKey}, ${mime}, ${size}, ${Number.isFinite(duration) ? duration : null}, 'uploading',
            ${JSON.stringify(audioParts)}::jsonb, ${JSON.stringify(frameKeys)}::jsonb, ${source})`;

  const [videoUrl, audioUrls, frameUrls] = await Promise.all([
    signedUploadUrl(user.id, "recordings", videoKey, mime, 3600),
    Promise.all(audioParts.map((p) => signedUploadUrl(user.id, "recordings", p.key, p.mime, 1800))),
    Promise.all(frameKeys.map((k) => signedUploadUrl(user.id, "recordings", k, "image/jpeg", 1800))),
  ]);
  await logUsage(user.id, "recording_upload_started", { source, size, duration });
  return NextResponse.json({ id: rid, video: { url: videoUrl, contentType: mime }, audio: audioUrls.map((url, i) => ({ url, contentType: audioParts[i].mime })), frames: frameUrls });
});
