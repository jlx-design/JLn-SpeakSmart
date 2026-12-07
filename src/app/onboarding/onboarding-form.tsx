"use client";

import { useActionState } from "react";
import { completeOnboarding } from "./actions";
import { ActionForm, Alert, Field, SelectField, SubmitButton, TextAreaField } from "@/components/ui/form";
import { EXPERIENCE_LEVELS, INTENDED_USES, LANGUAGES } from "@/lib/options";

function Consent({ name, title, body, error, required }: { name: string; title: string; body: string; error?: string; required?: boolean }) {
  return (
    <div>
      <label className="flex gap-3 rounded-xl border border-line bg-white p-4">
        <input type="checkbox" name={name} className="mt-1 size-4 shrink-0 accent-brand-500" aria-describedby={error ? `${name}-err` : undefined} />
        <span>
          <span className="block text-sm font-semibold text-ink">
            {title} {required ? <span className="font-normal text-muted">(required)</span> : <span className="font-normal text-muted">(optional)</span>}
          </span>
          <span className="mt-1 block text-sm text-muted">{body}</span>
        </span>
      </label>
      {error && <p id={`${name}-err`} className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

export function OnboardingForm({ defaultName, aiLabel, aiNote }: { defaultName: string; aiLabel: string; aiNote: string }) {
  const [state, action] = useActionState(completeOnboarding, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <ActionForm action={action} className="mt-8 space-y-8" noValidate>
      {state?.error && <Alert>{state.error}</Alert>}
      {Object.keys(fe).length > 0 && <Alert>Please check the highlighted fields.</Alert>}
      <section className="card space-y-5 p-6">
        <h2 className="font-semibold text-navy-900">About you</h2>
        <Field label="Full name" name="full_name" defaultValue={defaultName} autoComplete="name" required error={fe.full_name} />
        <Field
          label="Professional or educational background"
          name="background"
          placeholder="e.g. BSc Nursing student, or Marketing manager in retail"
          error={fe.background}
          hint="Optional"
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Experience level" name="experience_level" options={EXPERIENCE_LEVELS} placeholder="Choose…" required error={fe.experience_level} />
          <SelectField label="Preferred language" name="preferred_language" options={LANGUAGES} defaultValue="en" required error={fe.preferred_language} />
        </div>
      </section>
      <section className="card space-y-5 p-6">
        <h2 className="font-semibold text-navy-900">Your goals</h2>
        <TextAreaField
          label="Primary preparation goal"
          name="primary_goal"
          rows={3}
          placeholder="e.g. Land a graduate analyst role, or deliver my thesis defence confidently"
          required
          error={fe.primary_goal}
        />
        <fieldset>
          <legend className="label">How will you use JLn SpeakSmart?</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {INTENDED_USES.map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-white px-4 py-3 text-sm font-medium has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
                <input type="radio" name="intended_use" value={v} className="accent-brand-500" defaultChecked={v === "both"} />
                {l}
              </label>
            ))}
          </div>
          {fe.intended_use && <p className="mt-1.5 text-sm text-red-600">{fe.intended_use}</p>}
        </fieldset>
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold text-navy-900">Privacy and consent</h2>
        <Consent
          name="recording_consent"
          required
          title="Recording"
          body="I agree that JLn SpeakSmart may use my camera and microphone when I start a recording, and store my recordings privately in my account."
          error={fe.recording_consent}
        />
        <Consent
          name="ai_consent"
          required
          title="AI processing"
          body={`I agree that my recordings, transcripts and uploaded materials are processed by AI (${aiLabel}, via our servers) to generate transcripts, questions and feedback.${aiNote ? ` ${aiNote}` : ""}`}
          error={fe.ai_consent}
        />
        <Consent
          name="training_consent"
          title="Model improvement"
          body="I allow JLn SpeakSmart to use my materials and recordings to improve its coaching. Leaving this unticked means we never use them for that. (This does not change the AI provider terms above.)"
        />
      </section>
      <SubmitButton pendingText="Saving…" className="btn-primary w-full py-3 text-base sm:w-auto sm:px-8">Continue to my dashboard</SubmitButton>
    </ActionForm>
  );
}
