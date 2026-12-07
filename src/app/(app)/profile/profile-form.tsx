"use client";

import { useActionState } from "react";
import { updateProfile } from "./actions";
import { ActionForm, Alert, Field, SelectField, SubmitButton, TextAreaField } from "@/components/ui/form";
import { EXPERIENCE_LEVELS, INTENDED_USES, LANGUAGES } from "@/lib/options";
import type { Profile } from "@/lib/dal";

export function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const [state, action] = useActionState(updateProfile, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <ActionForm action={action} className="card max-w-3xl space-y-5 p-6 sm:p-8" noValidate>
      {state?.message && <Alert tone="success">{state.message}</Alert>}
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="full_name" defaultValue={profile.full_name ?? ""} required error={fe.full_name} />
        <Field label="Email" name="email_display" defaultValue={email} disabled hint="Your sign-in email can't be changed here." />
      </div>
      <Field label="Professional or educational background" name="background" defaultValue={profile.background ?? ""} hint="Optional" error={fe.background} />
      <div className="grid gap-5 sm:grid-cols-3">
        <SelectField label="Experience level" name="experience_level" options={EXPERIENCE_LEVELS} defaultValue={profile.experience_level ?? ""} placeholder="Choose…" error={fe.experience_level} />
        <SelectField label="Preferred language" name="preferred_language" options={LANGUAGES} defaultValue={profile.preferred_language} error={fe.preferred_language} />
        <SelectField label="Intended use" name="intended_use" options={INTENDED_USES} defaultValue={profile.intended_use ?? "both"} error={fe.intended_use} />
      </div>
      <TextAreaField label="Primary preparation goal" name="primary_goal" rows={3} defaultValue={profile.primary_goal ?? ""} error={fe.primary_goal} />
      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton className="btn-primary" pendingText="Saving…">Save profile</SubmitButton>
      </div>
    </ActionForm>
  );
}
