import "server-only";
import { sql } from "@/lib/db";
import { aiErrorMessage, chatJson, trackJob, transcribe, AiNotConfigured } from "@/lib/ai/client";
import { SAFETY_RULES, clip, documentsBlock, evaluationSchema } from "@/lib/ai/prompts";
import { describeSession, sessionDocuments } from "@/lib/ai/features";
import { combineMetrics, computeMetrics, type SpeechMetrics } from "@/lib/metrics";
import { RUBRIC_VERSION, rubricFor, type AnswerFeedback, type CategoryResult } from "@/lib/rubrics";
import { getAiConfig } from "@/lib/settings";
import { readObject } from "@/lib/storage";
import { logUsage } from "@/lib/dal";

type Stage = "transcribing" | "analysing" | "generating_feedback" | "preparing_report" | "completed";

export type AudioPart = { key: string; seconds: number; mime: string };

type RecordingRow = {
  id: string;
  question_id: string | null;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  duration: string | number | null;
  audio_paths: AudioPart[];
  frame_paths: string[];
};

async function setStage(evaluationId: string, stage: Stage) {
  await sql`update evaluations set stage = ${stage}, status = 'running' where id = ${evaluationId}`;
}

const MAX_DIRECT_AUDIO = 24 * 1024 * 1024;

/** Transcribes a recording once and caches the transcript with its speech metrics. */
export async function ensureTranscript(userId: string, rec: RecordingRow, language: string, sessionId: string) {
  const existing = await sql`select transcript_text, metrics from transcripts where recording_id = ${rec.id}`;
  if (existing.length) return { text: String(existing[0].transcript_text), metrics: existing[0].metrics as SpeechMetrics };

  const cfg = await getAiConfig();
  if (!cfg.transcribeProvider) throw new AiNotConfigured();
  const parts: AudioPart[] = rec.audio_paths?.length
    ? rec.audio_paths
    : [{ key: rec.storage_path, seconds: Number(rec.duration ?? 0), mime: rec.mime_type ?? "video/webm" }];
  if (!rec.audio_paths?.length && Number(rec.size_bytes ?? 0) > MAX_DIRECT_AUDIO) {
    throw new Error("NO_AUDIO_TRACK");
  }

  const texts: string[] = [];
  const segments: { start: number; end: number; text: string }[] = [];
  let offset = 0;
  let segmentsOk = true;
  let lang: string | null = null;
  for (const [i, part] of parts.entries()) {
    const bytes = await readObject(userId, "recordings", part.key);
    const ext = part.mime.includes("wav") ? "wav" : part.mime.includes("mp4") ? "mp4" : "webm";
    const res = await trackJob({ userId, type: "transcription", model: cfg.models.transcription, sessionId, recordingId: rec.id }, () =>
      transcribe(cfg.transcribeProvider!, cfg.models.transcription, bytes, `part-${i}.${ext}`, part.mime, language),
    );
    texts.push(res.text.trim());
    lang = lang ?? res.language;
    if (res.segments) for (const s of res.segments) segments.push({ start: s.start + offset, end: s.end + offset, text: s.text });
    else segmentsOk = false;
    offset += part.seconds || res.duration || 0;
  }
  const text = texts.filter(Boolean).join(" ").trim();
  const duration = Number(rec.duration ?? 0) || offset || null;
  const metrics = computeMetrics(text, duration, segmentsOk && segments.length ? segments : null);
  await sql`
    insert into transcripts (recording_id, user_id, transcript_text, language, segments, metrics, model)
    values (${rec.id}, ${userId}, ${text}, ${lang}, ${segmentsOk && segments.length ? JSON.stringify(segments) : null}::jsonb, ${JSON.stringify(metrics)}::jsonb, ${cfg.models.transcription})
    on conflict (recording_id) do update set transcript_text = excluded.transcript_text, metrics = excluded.metrics`;
  await sql`update recordings set status = 'transcribed' where id = ${rec.id}`;
  return { text, metrics };
}

async function loadFrames(userId: string, keys: string[], max: number) {
  const picked = keys.length <= max ? keys : Array.from({ length: max }, (_, i) => keys[Math.floor((i * keys.length) / max)]);
  const out: string[] = [];
  for (const key of picked) {
    try {
      const bytes = await readObject(userId, "recordings", key);
      if (bytes.length > 400_000) continue;
      out.push(`data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`);
    } catch {
      // A missing frame only reduces the visual evidence.
    }
  }
  return out;
}

type EvalOutput = {
  summary: string;
  categories: { key: string; assessed: boolean; score: number | null; evidence: string; feedback: string }[];
  strengths: { title: string; detail: string; evidence: string }[];
  improvements: { title: string; detail: string; suggestion: string }[];
  answers: AnswerFeedback[];
  better_phrasing: { original: string; improved: string; why: string }[];
  visual_observations: { aspect: string; observation: string; suggestion: string }[];
  practice_tasks: { title: string; description: string; category: string }[];
  next_focus: string;
};

function paceGuide(m: SpeechMetrics) {
  const lines = [`Words spoken: ${m.word_count}`];
  if (m.duration_seconds) lines.push(`Speaking time: ${Math.round(m.duration_seconds / 6) / 10} minutes`);
  if (m.words_per_minute) lines.push(`Pace: ${m.words_per_minute} words per minute (a comfortable range for most listeners is about 120 to 160)`);
  lines.push(`Filler words counted: ${m.filler_count}${m.fillers_per_minute != null ? ` (${m.fillers_per_minute} per minute)` : ""}${Object.keys(m.filler_breakdown).length ? `, ${Object.entries(m.filler_breakdown).map(([k, v]) => `${k} ×${v}`).join(", ")}` : ""}`);
  if (m.timestamps_available) lines.push(`Pauses of 2.5 seconds or more: ${m.long_pauses}; longest pause: ${m.longest_pause_seconds} s`);
  else lines.push("Pause timing: not available for this recording");
  return lines.join("\n");
}

/** Runs (or resumes) a report: transcribe, analyse, generate feedback, save. */
export async function runReport(evaluationId: string, userId: string) {
  const evRows = await sql`select * from evaluations where id = ${evaluationId} and user_id = ${userId}`;
  const ev = evRows[0];
  if (!ev) return;
  const sessionRows = await sql`select * from preparation_sessions where id = ${ev.session_id} and user_id = ${userId}`;
  const session = sessionRows[0];
  if (!session) return;
  const type = String(session.session_type);
  const configuration = session.configuration as Record<string, unknown>;
  const profileRows = await sql`select preferred_language from profiles where id = ${userId}`;
  const language = String(profileRows[0]?.preferred_language ?? "en");

  await sql`update evaluations set status = 'running', attempts = attempts + 1, error_message = null where id = ${evaluationId}`;
  await sql`update preparation_sessions set status = 'processing' where id = ${session.id}`;

  try {
    const cfg = await getAiConfig();
    if (!cfg.provider || !cfg.transcribeProvider) throw new AiNotConfigured();
    const ids = (ev.recording_ids as string[]) ?? [];
    const recs = (await sql`
      select r.*, q.question, q.position from recordings r left join session_questions q on q.id = r.question_id
      where r.user_id = ${userId} and r.id = any(${ids}::uuid[])`) as unknown as (RecordingRow & { question: string | null; position: number | null })[];
    if (!recs.length) throw new Error("NO_RECORDINGS");
    recs.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

    // 1. Transcribe
    await setStage(evaluationId, "transcribing");
    const transcripts: { rec: (typeof recs)[number]; text: string; metrics: SpeechMetrics }[] = [];
    for (const rec of recs) {
      await sql`update recordings set status = 'transcribing' where id = ${rec.id} and status <> 'transcribed'`;
      const t = await ensureTranscript(userId, rec, language, String(session.id));
      transcripts.push({ rec, ...t });
    }
    const totalWords = transcripts.reduce((a, t) => a + t.metrics.word_count, 0);
    if (totalWords < 15) throw new Error("TOO_SHORT");

    // 2. Analyse
    await setStage(evaluationId, "analysing");
    const metrics = combineMetrics(transcripts.map((t) => t.metrics));
    const frameKeys = recs.flatMap((r) => r.frame_paths ?? []);
    const frames = cfg.vision && frameKeys.length ? await loadFrames(userId, frameKeys, type === "interview" ? 4 : 6) : [];
    const docs = await sessionDocuments(userId, String(session.id));

    // 3. Generate feedback
    await setStage(evaluationId, "generating_feedback");
    const rubric = rubricFor(type);
    const budget = cfg.promptBudget;
    const transcriptBlock =
      type === "interview"
        ? transcripts
            .map((t, i) => `<answer index="${i}">\nQuestion: ${t.rec.question ?? "Open question"}\nTranscript: ${clip(t.text, Math.floor((budget * 0.45) / transcripts.length))}\n</answer>`)
            .join("\n\n")
        : `<transcript>\n${clip(transcripts.map((t) => t.text).join("\n"), Math.floor(budget * 0.5))}\n</transcript>`;
    const targetMinutes = Number(configuration.duration_minutes ?? 0);
    const instructions = `Evaluate this ${type} practice using the rubric.

Rubric (score each category 0 to 100, where 50 is a developing performance and 85+ is excellent; when a category cannot be assessed, set assessed to false and score to 0):
${rubric.map((c) => `- ${c.key}: ${c.label}. ${c.guide}`).join("\n")}

Measured speech metrics (objective, computed from the transcript):
${paceGuide(metrics)}
${type === "presentation" && targetMinutes ? `Target duration: ${targetMinutes} minutes.` : ""}

Video frames provided: ${frames.length ? `${frames.length} still frames sampled across the recording.` : "none, so mark the presence category as not assessed and return no visual observations."}

Return:
- summary: 2 to 4 sentences.
- categories: one entry per rubric key, with a transcript quote or metric as evidence.
- strengths (2 to 4) and improvements (2 to 4), each specific and actionable.
- answers: ${type === "interview" ? "one entry per answer index, with STAR coverage (star_applicable is false for questions where STAR does not fit, such as motivation questions), feedback, and a stronger answer outline built only from what the candidate said, with [bracketed placeholders] for missing details." : "an empty list."}
- better_phrasing: 2 to 4 sentences from the transcript rewritten more clearly or confidently, keeping the user's meaning.
- visual_observations: observable factors only.
- practice_tasks: 3 to 5 short exercises targeting the weakest areas.
- next_focus: the single most valuable thing to practise next.`;

    const userContent = [
      { type: "text" as const, text: `${type === "interview" ? "Interview" : "Presentation"} details:\n${describeSession(type, configuration)}\n\nUser's documents:\n${documentsBlock(docs, Math.floor(budget * 0.25))}\n\n${transcriptBlock}\n\n${instructions}` },
      ...frames.map((url) => ({ type: "image_url" as const, image_url: { url, detail: "low" as const } })),
    ];

    const out = await trackJob({ userId, type: "evaluation", model: cfg.models.evaluation, sessionId: String(session.id) }, () =>
      chatJson<EvalOutput>({
        provider: cfg.provider!,
        model: cfg.models.evaluation,
        system: `You are an expert ${type === "interview" ? "interview" : "presentation"} coach producing a practice report.\n${SAFETY_RULES}`,
        user: userContent,
        schemaName: "practice_report",
        schema: evaluationSchema(type),
        maxTokens: 12000,
      }),
    );

    // 4. Prepare report: apply hard rules, then compute the overall score ourselves.
    await setStage(evaluationId, "preparing_report");
    const byKey = new Map(out.categories.map((c) => [c.key, c]));
    const categories: CategoryResult[] = rubric.map((r) => {
      const c = byKey.get(r.key);
      let assessed = Boolean(c?.assessed && typeof c.score === "number");
      let note = "";
      if (r.kind === "visual" && !frames.length) {
        assessed = false;
        note = cfg.vision ? "No video frames were available for this recording." : "Visual cues are not assessed with the current AI service.";
      }
      if (r.kind === "pace" && metrics.words_per_minute == null) {
        assessed = false;
        note = "Speaking time could not be measured for this recording.";
      }
      if (r.kind === "timing" && (!metrics.duration_seconds || !targetMinutes)) {
        assessed = false;
        note = "Recording length or target duration was not available.";
      }
      return {
        key: r.key,
        label: r.label,
        assessed,
        score: assessed ? Math.max(0, Math.min(100, Math.round(c!.score!))) : null,
        evidence: assessed ? (c?.evidence ?? "") : "",
        feedback: assessed ? (c?.feedback ?? "") : note || c?.feedback || "There was not enough information to assess this.",
      };
    });
    const scored = categories.filter((c) => c.assessed && c.score != null);
    const overall = scored.length >= 2 ? Math.round(scored.reduce((a, c) => a + c.score!, 0) / scored.length) : null;

    const detailed = {
      summary: out.summary,
      answers: type === "interview" ? out.answers : [],
      better_phrasing: out.better_phrasing,
      visual_observations: frames.length ? out.visual_observations : [],
      next_focus: out.next_focus,
      frames_used: frames.length,
      provider: cfg.provider,
    };

    await sql`
      update evaluations set
        overall_score = ${overall},
        category_scores = ${JSON.stringify(categories)}::jsonb,
        strengths = ${JSON.stringify(out.strengths)}::jsonb,
        improvements = ${JSON.stringify(out.improvements)}::jsonb,
        detailed_feedback = ${JSON.stringify(detailed)}::jsonb,
        metrics = ${JSON.stringify(metrics)}::jsonb,
        model = ${cfg.models.evaluation},
        rubric_version = ${RUBRIC_VERSION}
      where id = ${evaluationId}`;

    await sql`delete from practice_tasks where evaluation_id = ${evaluationId}`;
    for (const t of out.practice_tasks.slice(0, 6)) {
      await sql`
        insert into practice_tasks (user_id, evaluation_id, task_title, description, category, source, session_type)
        values (${userId}, ${evaluationId}, ${t.title.slice(0, 200)}, ${t.description.slice(0, 1000)}, ${t.category.slice(0, 80)}, 'report', ${type})`;
    }
    await sql`update recordings set status = 'evaluated' where id = any(${ids}::uuid[]) and user_id = ${userId}`;
    await sql`update evaluations set status = 'completed', stage = 'completed' where id = ${evaluationId}`;
    await sql`update preparation_sessions set status = 'completed' where id = ${session.id}`;
    await logUsage(userId, "report_completed", { type, overall, frames: frames.length });
  } catch (err) {
    let message = aiErrorMessage(err);
    if (err instanceof Error && err.message === "TOO_SHORT") message = "We could hear very little speech in this recording. Check your microphone and try a longer take.";
    if (err instanceof Error && err.message === "NO_RECORDINGS") message = "No recordings were found for this report.";
    if (err instanceof Error && err.message === "NO_AUDIO_TRACK") message = "This video is too large to transcribe directly and its audio could not be prepared. Try recording in the studio instead.";
    console.error("report failed", evaluationId, err);
    await sql`update evaluations set status = 'failed', error_message = ${message} where id = ${evaluationId}`;
    await sql`update preparation_sessions set status = 'failed' where id = ${session.id} and status = 'processing'`;
  }
}

/** Marks jobs that stopped without finishing (for example after a timeout) as failed so they can be retried. */
export async function failStaleJobs(userId: string) {
  await sql`
    update evaluations set status = 'failed', error_message = 'This report took too long and was stopped. Please retry.'
    where user_id = ${userId} and status in ('queued', 'running') and updated_at < now() - interval '6 minutes'`;
}
