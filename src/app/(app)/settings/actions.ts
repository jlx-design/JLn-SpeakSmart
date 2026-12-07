"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { logUsage, rateLimit, requireOnboarded } from "@/lib/dal";
import { deleteAllUserObjects } from "@/lib/storage";
import { passwordSchema, type FormState } from "@/lib/validation";

const RETENTION = [30, 90, 180, 365, 730] as const;

export async function updatePrivacy(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireOnboarded();
  const retention = Number(fd.get("retention_days"));
  if (!RETENTION.includes(retention as (typeof RETENTION)[number])) return { error: "Choose a retention period." };
  const recording = fd.get("recording_consent") === "on";
  const ai = fd.get("ai_consent") === "on";
  const training = fd.get("training_consent") === "on";
  await sql`
    update profiles set
      retention_days = ${retention},
      recording_consent_at = case when ${recording} then coalesce(recording_consent_at, now()) else null end,
      ai_processing_consent_at = case when ${ai} then coalesce(ai_processing_consent_at, now()) else null end,
      training_consent = ${training}
    where id = ${user.id}`;
  await logUsage(user.id, "privacy_updated", { recording, ai, training, retention });
  revalidatePath("/settings");
  return {
    message:
      !recording || !ai
        ? "Saved. Recording and AI feedback stay switched off until you give consent again."
        : "Privacy settings saved.",
  };
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  await requireOnboarded();
  const current = String(fd.get("current_password") ?? "");
  const next = passwordSchema.safeParse(fd.get("new_password"));
  if (!current) return { fieldErrors: { current_password: "Enter your current password." } };
  if (!next.success) return { fieldErrors: { new_password: next.error.issues[0].message } };
  if (fd.get("new_password") !== fd.get("confirm_password")) return { fieldErrors: { confirm_password: "Passwords don't match." } };
  const { error } = await auth.changePassword({ currentPassword: current, newPassword: next.data, revokeOtherSessions: true });
  if (error) {
    const code = (error.code ?? "").toLowerCase();
    if (code.includes("invalid")) return { fieldErrors: { current_password: "Your current password is incorrect." } };
    return { error: "We couldn't change your password. Please try again." };
  }
  return { message: "Password changed. Other devices have been signed out." };
}

const deleteSchema = z.object({ confirm: z.literal("DELETE"), password: z.string().min(1) });

export async function deleteAccount(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireOnboarded();
  const parsed = deleteSchema.safeParse({ confirm: String(fd.get("confirm") ?? "").trim(), password: fd.get("password") });
  if (!parsed.success) return { error: "Type DELETE and enter your password to confirm." };
  if (!(await rateLimit(`delete:${user.id}`, 5, 3600))) return { error: "Too many attempts. Please try again later." };

  // Re-verify the password before destroying anything.
  const check = await auth.signIn.email({ email: user.email, password: parsed.data.password });
  if (check.error) return { error: "Your password is incorrect." };

  try {
    await deleteAllUserObjects(user.id);
  } catch {
    return { error: "We couldn't delete your stored files, so your account was not deleted. Please try again." };
  }
  // Deleting the auth user cascades to every app table (profiles, sessions, documents, recordings, reports).
  await sql`delete from neon_auth.session where "userId" = ${user.id}`;
  await sql`delete from neon_auth.account where "userId" = ${user.id}`;
  await sql`delete from neon_auth."user" where id = ${user.id}`;
  await logUsage(user.id, "account_deleted");
  await auth.signOut().catch(() => undefined);
  redirect("/?deleted=1");
}
