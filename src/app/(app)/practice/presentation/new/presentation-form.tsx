"use client";

import { useActionState } from "react";
import { createPresentationSession } from "../../actions";
import { ActionForm, Alert, Field, SelectField, SubmitButton, TextAreaField } from "@/components/ui/form";
import { PRESENTATION_STYLES, PRESENTATION_TYPES } from "@/lib/options";

export function PresentationForm() {
  const [state, action] = useActionState(createPresentationSession, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <ActionForm action={action} className="card max-w-3xl space-y-5 p-6 sm:p-8" noValidate>
      {state?.error && <Alert>{state.error}</Alert>}
      <Field label="Presentation title" name="title" placeholder="e.g. Q3 Product Roadmap Update" required error={fe.title} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Topic" name="topic" placeholder="What is it about?" required error={fe.topic} />
        <Field label="Audience" name="audience" placeholder="e.g. Senior leadership team" required error={fe.audience} />
        <SelectField label="Presentation type" name="presentation_type" options={PRESENTATION_TYPES} defaultValue="business" required error={fe.presentation_type} />
        <SelectField label="Desired style" name="style" options={PRESENTATION_STYLES} defaultValue="conversational" required error={fe.style} />
        <Field label="Duration (minutes)" name="duration_minutes" type="number" min={1} max={90} defaultValue={10} required error={fe.duration_minutes} />
      </div>
      <TextAreaField label="Purpose" name="purpose" rows={2} placeholder="e.g. Secure approval for next quarter's budget" required error={fe.purpose} />
      <TextAreaField
        label="Key learning objectives or expected outcomes"
        name="objectives"
        rows={4}
        placeholder="One per line. What should the audience know, feel or do afterwards?"
        error={fe.objectives}
        hint="Optional, but it helps the feedback check whether you achieved what you set out to."
      />
      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton className="btn-primary" pendingText="Creating session…">Create session</SubmitButton>
      </div>
    </ActionForm>
  );
}
