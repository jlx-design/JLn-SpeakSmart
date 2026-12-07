import "server-only";
import { cache } from "react";
import { sql } from "@/lib/db";
import { PROVIDERS, activeProvider, transcriptionProvider, type Provider } from "@/lib/ai/client";

export type AiModels = { evaluation: string; transcription: string; coach: string };
export type UploadSettings = { max_document_mb: number; max_recording_mb: number };
export type Maintenance = { enabled: boolean; message: string };

/** Model overrides are stored per provider, so switching provider never sends a model name to the wrong service. */
export type ModelOverrides = Partial<Record<Provider, Partial<AiModels>>>;

export type PlatformSettings = { model_overrides: ModelOverrides; uploads: UploadSettings; maintenance: Maintenance; admin_emails: string[] };

/** Admin-editable platform settings, read once per request. */
export const getSettings = cache(async (): Promise<PlatformSettings> => {
  const rows = await sql`select key, value from platform_settings`;
  const map = Object.fromEntries(rows.map((r) => [String(r.key), r.value])) as Record<string, unknown>;
  const overrides = (map.model_overrides ?? {}) as ModelOverrides;
  const uploads = (map.uploads ?? {}) as Partial<UploadSettings>;
  const maintenance = (map.maintenance ?? {}) as Partial<Maintenance>;
  return {
    model_overrides: overrides,
    uploads: { max_document_mb: Number(uploads.max_document_mb ?? 20), max_recording_mb: Number(uploads.max_recording_mb ?? 500) },
    maintenance: { enabled: Boolean(maintenance.enabled), message: String(maintenance.message ?? "") },
    admin_emails: Array.isArray(map.admin_emails) ? (map.admin_emails as string[]) : [],
  };
});

export type Plan = {
  id: string;
  name: string;
  description: string;
  monthly_sessions: number | null;
  max_recording_minutes: number;
  storage_mb: number;
  features: string[];
  is_active: boolean;
  sort_order: number;
};

export async function getPlan(planId: string): Promise<Plan> {
  const rows = await sql`select * from plans where id = ${planId}`;
  return (rows[0] as unknown as Plan) ?? {
    id: "free", name: "Free", description: "", monthly_sessions: 5, max_recording_minutes: 10, storage_mb: 500, features: [], is_active: true, sort_order: 0,
  };
}

/** Bytes the user currently stores across documents and recordings. */
export async function storageUsedBytes(userId: string): Promise<number> {
  const rows = await sql`
    select coalesce((select sum(file_size) from documents where user_id = ${userId}), 0)
         + coalesce((select sum(size_bytes) from recordings where user_id = ${userId}), 0) as used`;
  return Number(rows[0]?.used ?? 0);
}

export type AiConfig = {
  provider: Provider | null;
  transcribeProvider: Provider | null;
  models: AiModels;
  vision: boolean;
  promptBudget: number;
};

/** Which provider and models to use right now. */
export async function getAiConfig(): Promise<AiConfig> {
  const provider = activeProvider();
  const tp = transcriptionProvider();
  const settings = await getSettings();
  const pick = (p: Provider | null, field: keyof AiModels) =>
    p ? settings.model_overrides[p]?.[field] || PROVIDERS[p].defaults[field] : "";
  return {
    provider,
    transcribeProvider: tp,
    models: { evaluation: pick(provider, "evaluation"), transcription: pick(tp, "transcription"), coach: pick(provider, "coach") },
    vision: provider ? PROVIDERS[provider].vision : false,
    promptBudget: provider ? PROVIDERS[provider].promptBudget : 0,
  };
}
