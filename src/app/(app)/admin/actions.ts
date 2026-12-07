"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/dal";
import { PROVIDERS, type Provider } from "@/lib/ai/client";
import { cleanText, emailSchema } from "@/lib/validation";

type Result = { error?: string; message?: string };

async function audit(adminId: string, action: string, target: string | null, justification: string | null, metadata: Record<string, unknown>) {
  await sql`insert into admin_audit_log (admin_id, action, target_user_id, justification, metadata) values (${adminId}, ${action}, ${target}, ${justification}, ${JSON.stringify(metadata)}::jsonb)`;
}

export async function updateUser(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const target = String(fd.get("user_id") ?? "");
  const plan = String(fd.get("plan_id") ?? "");
  const role = String(fd.get("role") ?? "");
  const reason = cleanText(fd.get("reason"), 300);
  if (!/^[0-9a-f-]{36}$/i.test(target)) return { error: "Invalid user." };
  if (reason.length < 5) return { error: "Give a short reason for the change (it is recorded in the audit log)." };
  if (!["user", "admin"].includes(role)) return { error: "Invalid role." };
  if (target === user.id && role !== "admin") return { error: "You can't remove your own admin access." };
  const plans = await sql`select id from plans where id = ${plan}`;
  if (!plans.length) return { error: "Invalid plan." };
  const before = await sql`select plan_id, role from profiles where id = ${target}`;
  if (!before.length) return { error: "User not found." };
  await sql`update profiles set plan_id = ${plan}, role = ${role}::user_role where id = ${target}`;
  await audit(user.id, "update_user", target, reason, { before: before[0], after: { plan_id: plan, role } });
  revalidatePath("/admin/users");
  return { message: "Saved." };
}

const planSchema = z.object({
  id: z.enum(["free", "pro", "premium"]),
  description: z.string().max(300),
  monthly_sessions: z.union([z.literal(""), z.coerce.number().int().min(0).max(10000)]),
  max_recording_minutes: z.coerce.number().int().min(1).max(180),
  storage_mb: z.coerce.number().int().min(10).max(1_000_000),
  is_active: z.boolean(),
});

export async function updatePlan(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const parsed = planSchema.safeParse({
    id: fd.get("id"),
    description: cleanText(fd.get("description"), 300),
    monthly_sessions: String(fd.get("monthly_sessions") ?? "").trim(),
    max_recording_minutes: fd.get("max_recording_minutes"),
    storage_mb: fd.get("storage_mb"),
    is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) return { error: "Check the values: sessions 0 to 10000 (blank for unlimited), minutes 1 to 180, storage at least 10 MB." };
  const p = parsed.data;
  const sessions = p.monthly_sessions === "" ? null : p.monthly_sessions;
  await sql`
    update plans set description = ${p.description}, monthly_sessions = ${sessions}, max_recording_minutes = ${p.max_recording_minutes},
      storage_mb = ${p.storage_mb}, is_active = ${p.is_active} where id = ${p.id}`;
  await audit(user.id, "update_plan", null, null, { plan: p.id, monthly_sessions: sessions, max_recording_minutes: p.max_recording_minutes, storage_mb: p.storage_mb, is_active: p.is_active });
  revalidatePath("/admin/plans");
  return { message: `${p.id} plan saved.` };
}

async function saveSetting(adminId: string, key: string, value: unknown) {
  await sql`
    insert into platform_settings (key, value, updated_by, updated_at) values (${key}, ${JSON.stringify(value)}::jsonb, ${adminId}, now())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(adminId, "update_setting", null, null, { key, value });
}

const MODEL = /^[a-zA-Z0-9._:/-]{0,80}$/;

export async function updateModels(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const overrides: Record<string, Record<string, string>> = {};
  for (const p of Object.keys(PROVIDERS) as Provider[]) {
    for (const field of ["evaluation", "transcription", "coach"]) {
      const v = String(fd.get(`${p}.${field}`) ?? "").trim();
      if (!MODEL.test(v)) return { error: `Model names can only contain letters, numbers and . _ : / - (${p} ${field}).` };
      if (v) (overrides[p] ??= {})[field] = v;
    }
  }
  await saveSetting(user.id, "model_overrides", overrides);
  revalidatePath("/admin/settings");
  return { message: "Model settings saved." };
}

export async function updateUploads(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const doc = Number(fd.get("max_document_mb"));
  const rec = Number(fd.get("max_recording_mb"));
  if (!Number.isInteger(doc) || doc < 1 || doc > 20) return { error: "Document limit must be 1 to 20 MB." };
  if (!Number.isInteger(rec) || rec < 10 || rec > 2000) return { error: "Recording limit must be 10 to 2000 MB." };
  await saveSetting(user.id, "uploads", { max_document_mb: doc, max_recording_mb: rec });
  revalidatePath("/admin/settings");
  return { message: "Upload limits saved." };
}

export async function updateMaintenance(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const enabled = fd.get("enabled") === "on";
  const message = cleanText(fd.get("message"), 300);
  await saveSetting(user.id, "maintenance", { enabled, message });
  revalidatePath("/", "layout");
  return { message: enabled ? "Maintenance mode is on. New sessions and reports are paused." : "Maintenance mode is off." };
}

export async function updateAdminEmails(fd: FormData): Promise<Result> {
  const { user } = await requireAdmin();
  const raw = String(fd.get("emails") ?? "").split(/[\s,;]+/).filter(Boolean);
  const emails: string[] = [];
  for (const e of raw) {
    const r = emailSchema.safeParse(e);
    if (!r.success) return { error: `"${e}" is not a valid email address.` };
    emails.push(r.data);
  }
  if (emails.length > 20) return { error: "Up to 20 admin emails." };
  await saveSetting(user.id, "admin_emails", [...new Set(emails)]);
  revalidatePath("/admin/settings");
  return { message: "Saved. New accounts with these emails become admins when they sign up. Existing users can be promoted on the Users tab." };
}
