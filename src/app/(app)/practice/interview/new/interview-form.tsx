"use client";

import { useActionState } from "react";
import { createInterviewSession } from "../../actions";
import { ActionForm, Alert, Field, SelectField, SubmitButton } from "@/components/ui/form";
import { DIFFICULTY, EXPERIENCE_LEVELS, INTERVIEW_TYPES } from "@/lib/options";

const DURATIONS = [["10", "10 minutes"], ["15", "15 minutes"], ["20", "20 minutes"], ["30", "30 minutes"], ["45", "45 minutes"], ["60", "60 minutes"]] as const;

export function InterviewForm({ defaultLevel }: { defaultLevel: string }) {
  const [state, action] = useActionState(createInterviewSession, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <ActionForm action={action} className="card max-w-3xl space-y-5 p-6 sm:p-8" noValidate>
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Job title" name="job_title" placeholder="e.g. Graduate Data Analyst" required error={fe.job_title} />
        <Field label="Company name" name="company" placeholder="Optional" error={fe.company} hint="Optional" />
        <Field label="Industry" name="industry" placeholder="e.g. Financial services" required error={fe.industry} />
        <SelectField label="Experience level" name="experience_level" options={EXPERIENCE_LEVELS} defaultValue={defaultLevel} placeholder="Choose…" required error={fe.experience_level} />
        <SelectField label="Interview type" name="interview_type" options={INTERVIEW_TYPES} defaultValue="general" required error={fe.interview_type} />
        <SelectField label="Desired duration" name="duration_minutes" options={DURATIONS} defaultValue="20" required error={fe.duration_minutes} />
      </div>
      <fieldset>
        <legend className="label">Difficulty</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {DIFFICULTY.map(([v, l]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-4 py-3 text-sm font-medium has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="radio" name="difficulty" value={v} defaultChecked={v === "intermediate"} className="accent-brand-500" /> {l}
            </label>
          ))}
        </div>
        {fe.difficulty && <p className="mt-1.5 text-sm text-red-600">{fe.difficulty}</p>}
      </fieldset>
      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton className="btn-primary" pendingText="Creating session…">Create session</SubmitButton>
      </div>
    </ActionForm>
  );
}
