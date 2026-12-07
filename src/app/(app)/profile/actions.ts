"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireOnboarded } from "@/lib/dal";
import { readProfileForm } from "@/lib/profile-schema";
import { firstErrors, type FormState } from "@/lib/validation";

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireOnboarded();
  const parsed = readProfileForm(fd);
  if (!parsed.success) return { fieldErrors: firstErrors(parsed.error) };
  const p = parsed.data;
  await sql`
    update profiles set full_name = ${p.full_name}, background = ${p.background || null}, experience_level = ${p.experience_level},
      primary_goal = ${p.primary_goal}, preferred_language = ${p.preferred_language}, intended_use = ${p.intended_use}
    where id = ${user.id}`;
  revalidatePath("/", "layout");
  return { message: "Profile saved." };
}
