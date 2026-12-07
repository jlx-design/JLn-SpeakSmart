"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getProfile, logUsage, requireUser } from "@/lib/dal";
import { readProfileForm } from "@/lib/profile-schema";
import { firstErrors, type FormState } from "@/lib/validation";

export async function completeOnboarding(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  await getProfile(user);
  const parsed = readProfileForm(formData);
  const errors: Record<string, string> = parsed.success ? {} : firstErrors(parsed.error);
  if (formData.get("recording_consent") !== "on") errors.recording_consent = "Recording consent is needed to use the recording studio.";
  if (formData.get("ai_consent") !== "on") errors.ai_consent = "AI processing consent is needed to generate feedback.";
  if (!parsed.success || Object.keys(errors).length) return { fieldErrors: errors };

  const p = parsed.data;
  const training = formData.get("training_consent") === "on";
  await sql`
    update profiles set
      full_name = ${p.full_name},
      background = ${p.background || null},
      experience_level = ${p.experience_level},
      primary_goal = ${p.primary_goal},
      preferred_language = ${p.preferred_language},
      intended_use = ${p.intended_use},
      recording_consent_at = now(),
      ai_processing_consent_at = now(),
      training_consent = ${training},
      onboarded_at = coalesce(onboarded_at, now())
    where id = ${user.id}`;
  await logUsage(user.id, "onboarding_completed");
  revalidatePath("/", "layout");
  redirect("/dashboard?welcome=1");
}
