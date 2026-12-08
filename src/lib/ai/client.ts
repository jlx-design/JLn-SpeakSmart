import "server-only";
import OpenAI, { toFile } from "openai";
import { sql, ConfigurationError } from "@/lib/db";

/**
 * AI providers. All are reached through OpenAI-compatible endpoints, so one
 * client library serves them all. Keys live only in server environment variables.
 */
export type Provider = "openai" | "gemini" | "groq";

type ProviderInfo = {
  label: string;
  keyEnv: string;
  baseURL?: string;
  vision: boolean;
  /** How speech is turned into text with this provider. */
  transcription: "audio_api" | "chat_audio";
  defaults: { evaluation: string; transcription: string; coach: string };
  /** Tried in order when a model is overloaded, rate limited or unavailable. */
  fallbacks: string[];
  /** Approximate prompt budget in characters for documents and transcripts. */
  promptBudget: number;
};

export const PROVIDERS: Record<Provider, ProviderInfo> = {
  openai: {
    label: "OpenAI",
    keyEnv: "OPENAI_API_KEY",
    vision: true,
    transcription: "audio_api",
    defaults: { evaluation: "gpt-5.4-mini", transcription: "gpt-transcribe", coach: "gpt-5.4-mini" },
    fallbacks: [],
    promptBudget: 60000,
  },
  gemini: {
    label: "Google Gemini",
    keyEnv: "GEMINI_API_KEY",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    vision: true,
    transcription: "chat_audio",
    defaults: { evaluation: "gemini-3.6-flash", transcription: "gemini-3.6-flash", coach: "gemini-3.5-flash-lite" },
    fallbacks: ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
    promptBudget: 60000,
  },
  groq: {
    label: "Groq",
    keyEnv: "GROQ_API_KEY",
    baseURL: "https://api.groq.com/openai/v1",
    vision: false,
    transcription: "audio_api",
    defaults: { evaluation: "openai/gpt-oss-120b", transcription: "whisper-large-v3-turbo", coach: "openai/gpt-oss-20b" },
    fallbacks: ["openai/gpt-oss-20b"],
    promptBudget: 14000,
  },
};

/** The provider in use: AI_PROVIDER if set, otherwise the first one with a key. */
export function activeProvider(): Provider | null {
  const chosen = process.env.AI_PROVIDER?.toLowerCase() as Provider | undefined;
  if (chosen && PROVIDERS[chosen] && process.env[PROVIDERS[chosen].keyEnv]) return chosen;
  for (const p of ["openai", "gemini", "groq"] as Provider[]) if (process.env[PROVIDERS[p].keyEnv]) return p;
  return null;
}

/** Transcription can use a different provider (for example Groq) via TRANSCRIBE_PROVIDER. */
export function transcriptionProvider(): Provider | null {
  const chosen = process.env.TRANSCRIBE_PROVIDER?.toLowerCase() as Provider | undefined;
  if (chosen && PROVIDERS[chosen] && process.env[PROVIDERS[chosen].keyEnv]) return chosen;
  return activeProvider();
}

export function aiConfigured() {
  return activeProvider() != null && transcriptionProvider() != null;
}

export class AiNotConfigured extends ConfigurationError {
  constructor() {
    super("AI features are awaiting configuration. An administrator needs to add an AI service key.");
  }
}

const clients = new Map<Provider, OpenAI>();

export function clientFor(provider: Provider | null) {
  if (!provider) throw new AiNotConfigured();
  const info = PROVIDERS[provider];
  const key = process.env[info.keyEnv];
  if (!key) throw new AiNotConfigured();
  let c = clients.get(provider);
  if (!c) {
    c = new OpenAI({ apiKey: key, baseURL: info.baseURL, timeout: 150_000, maxRetries: 1 });
    clients.set(provider, c);
  }
  return c;
}

export type JobType = "extraction" | "question_generation" | "follow_up" | "outline_analysis" | "transcription" | "evaluation" | "coach";

/** Runs an AI call and records metadata (never content) in ai_jobs for monitoring. */
export async function trackJob<T>(
  meta: { userId: string; type: JobType; model?: string; sessionId?: string | null; recordingId?: string | null },
  fn: () => Promise<T>,
): Promise<T> {
  const started = Date.now();
  let jobId: string | null = null;
  try {
    const rows = await sql`
      insert into ai_jobs (user_id, job_type, model, session_id, recording_id)
      values (${meta.userId}, ${meta.type}, ${meta.model ?? null}, ${meta.sessionId ?? null}, ${meta.recordingId ?? null}) returning id`;
    jobId = String(rows[0].id);
  } catch {
    // Monitoring must never block the user.
  }
  try {
    const result = await fn();
    if (jobId) await sql`update ai_jobs set status = 'succeeded', duration_ms = ${Date.now() - started} where id = ${jobId}`.catch(() => {});
    return result;
  } catch (err) {
    const code = err instanceof OpenAI.APIError ? `${err.status ?? ""} ${err.code ?? err.type ?? ""}`.trim() : err instanceof Error ? err.name : "error";
    if (jobId) await sql`update ai_jobs set status = 'failed', duration_ms = ${Date.now() - started}, error_code = ${code.slice(0, 80)} where id = ${jobId}`.catch(() => {});
    throw err;
  }
}

/** Friendly message for an AI failure, safe to show users. */
export function aiErrorMessage(err: unknown): string {
  if (err instanceof ConfigurationError) return err.message;
  if (err instanceof OpenAI.APIError) {
    if (err.status === 401 || err.status === 403) return "The AI service rejected the API key. An administrator needs to check it.";
    if (err.status === 429) return "The AI service's usage limit was reached. Please try again in a few minutes.";
    if (err.status === 503 || err.status === 502) return "The AI service is busy right now. Please try again in a minute.";
    if (err.status === 413) return "This recording is too large for the AI service. Try a shorter take.";
    if (err.status === 400 || err.status === 404) return "The AI service could not process this request. An administrator may need to check the model settings.";
    return "The AI service is temporarily unavailable. Please try again.";
  }
  if (err instanceof Error && /timeout|timed out/i.test(err.message)) return "The AI service took too long to respond. Please try again.";
  return "Something went wrong while generating feedback. Please try again.";
}

type ContentPart = OpenAI.Chat.Completions.ChatCompletionContentPart;

const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]);

/**
 * Runs a call with the chosen model, then with the provider's fallback models
 * if the model is overloaded (503), rate limited (429) or unavailable (404).
 * Free tiers have per-model limits, so another model often still has capacity.
 */
async function withFallback<T>(provider: Provider, model: string, call: (model: string) => Promise<T>): Promise<T> {
  const models = [model, ...PROVIDERS[provider].fallbacks.filter((m) => m !== model)];
  let lastError: unknown;
  for (const m of models) {
    try {
      return await call(m);
    } catch (err) {
      lastError = err;
      if (!(err instanceof OpenAI.APIError) || !RETRYABLE.has(err.status ?? 0)) throw err;
    }
  }
  throw lastError;
}

/** Output limit parameter: OpenAI reasoning models need max_completion_tokens, others accept max_tokens. */
function limit(provider: Provider, tokens: number) {
  return provider === "openai" ? { max_completion_tokens: tokens } : { max_tokens: tokens };
}

function tuning(provider: Provider, model: string, temperature: number) {
  if (provider === "openai" && /^(gpt-5|gpt-6|o\d)/.test(model)) return { reasoning_effort: "low" as const };
  if (provider === "groq" && /gpt-oss/.test(model)) return { reasoning_effort: "low" as const, temperature };
  if (provider === "gemini") return { reasoning_effort: "low" as const, temperature };
  return { temperature };
}

function stripFences(text: string) {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
}

/** Chat completion that must return JSON matching a schema. */
export async function chatJson<T>(opts: {
  provider: Provider;
  model: string;
  system: string;
  user: string | ContentPart[];
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<T> {
  return withFallback(opts.provider, opts.model, (model) => chatJsonOnce<T>({ ...opts, model }));
}

async function chatJsonOnce<T>(opts: {
  provider: Provider;
  model: string;
  system: string;
  user: string | ContentPart[];
  schemaName: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<T> {
  const base = {
    model: opts.model,
    ...limit(opts.provider, opts.maxTokens ?? 8000),
    ...tuning(opts.provider, opts.model, 0.3),
  };
  let res: OpenAI.Chat.Completions.ChatCompletion;
  try {
    res = await clientFor(opts.provider).chat.completions.create({
      ...base,
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
      response_format: { type: "json_schema", json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
    });
  } catch (err) {
    // Some providers support only part of JSON Schema. Fall back to JSON mode with the schema in the instructions.
    if (!(err instanceof OpenAI.APIError) || err.status !== 400) throw err;
    res = await clientFor(opts.provider).chat.completions.create({
      ...base,
      messages: [
        { role: "system", content: `${opts.system}\n\nRespond with a single JSON object that matches this JSON Schema exactly:\n${JSON.stringify(opts.schema)}` },
        { role: "user", content: opts.user },
      ],
      response_format: { type: "json_object" },
    });
  }
  const choice = res.choices[0];
  if (choice?.message?.refusal) throw new Error("The AI declined this request.");
  const text = choice?.message?.content;
  if (!text) throw new Error(choice?.finish_reason === "length" ? "The AI response was cut off." : "The AI returned an empty response.");
  return JSON.parse(stripFences(text)) as T;
}

/** Plain chat completion for the coach. */
export async function chatText(opts: { provider: Provider; model: string; system: string; messages: { role: "user" | "assistant"; content: string }[]; maxTokens?: number }) {
  const res = await withFallback(opts.provider, opts.model, (model) => clientFor(opts.provider).chat.completions.create({
    model,
    messages: [{ role: "system", content: opts.system }, ...opts.messages],
    ...limit(opts.provider, opts.maxTokens ?? 2500),
    ...tuning(opts.provider, opts.model, 0.5),
  }));
  return res.choices[0]?.message?.content?.trim() ?? "";
}

export type TranscriptSegment = { start: number; end: number; text: string };
export type TranscriptionResult = { text: string; language: string | null; segments: TranscriptSegment[] | null; duration: number | null };

const FILLER_PROMPT = "Umm, let me think, uh... so, like, you know, I mean, hmm.";

/**
 * Transcribes one audio file (16 kHz mono WAV from the browser, or a short
 * original recording). Asks for timestamped segments where supported, which
 * are used for pace and pause analysis.
 */
export async function transcribe(provider: Provider, model: string, bytes: Uint8Array, fileName: string, mime: string, language?: string): Promise<TranscriptionResult> {
  const client = clientFor(provider);
  const lang = language && language.length === 2 ? language : undefined;

  if (PROVIDERS[provider].transcription === "chat_audio") {
    const format = mime.includes("wav") ? "wav" : "mp3";
    const res = await withFallback(provider, model, (m) => client.chat.completions.create({
      model: m,
      messages: [
        {
          role: "system",
          content:
            "You are a precise transcription engine. Transcribe the speech verbatim, including filler words such as um, uh, er, you know and I mean, false starts and repetitions. Do not correct grammar, summarise or add commentary. Output only the transcript text. If there is no speech, output an empty string.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: lang ? `The speech is most likely in language code "${lang}".` : "Transcribe this audio." },
            { type: "input_audio", input_audio: { data: Buffer.from(bytes).toString("base64"), format } },
          ],
        },
      ],
      ...limit(provider, 16000),
      ...tuning(provider, model, 0),
    }));
    return { text: res.choices[0]?.message?.content?.trim() ?? "", language: lang ?? null, segments: null, duration: null };
  }

  try {
    const res = (await client.audio.transcriptions.create({
      model,
      file: await toFile(bytes, fileName, { type: mime }),
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
      prompt: FILLER_PROMPT,
      ...(lang ? { language: lang } : {}),
    })) as unknown as { text: string; language?: string; duration?: number; segments?: { start: number; end: number; text: string }[] };
    return {
      text: res.text ?? "",
      language: res.language ?? lang ?? null,
      duration: typeof res.duration === "number" ? res.duration : null,
      segments: res.segments?.map((s) => ({ start: s.start, end: s.end, text: s.text.trim() })) ?? null,
    };
  } catch (err) {
    if (!(err instanceof OpenAI.APIError) || err.status !== 400) throw err;
  }
  const res = await client.audio.transcriptions.create({
    model,
    file: await toFile(bytes, fileName, { type: mime }),
    response_format: "json",
    prompt: FILLER_PROMPT,
    ...(lang ? { language: lang } : {}),
  });
  return { text: res.text ?? "", language: lang ?? null, duration: null, segments: null };
}
