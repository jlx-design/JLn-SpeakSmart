"use client";

import { useActionState } from "react";
import { changePassword, deleteAccount, updatePrivacy } from "./actions";
import { ActionForm, Alert, Field, SelectField, SubmitButton } from "@/components/ui/form";

const RETENTION = [["30", "30 days"], ["90", "90 days"], ["180", "6 months"], ["365", "1 year"], ["730", "2 years"]] as const;

function Toggle({ name, title, body, defaultChecked }: { name: string; title: string; body: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-start justify-between gap-6 py-4">
      <span>
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-sm text-muted">{body}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-1 h-6 w-11 shrink-0 rounded-full bg-line transition after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand-500 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400"
      />
    </label>
  );
}

export function PrivacyForm({ recording, ai, training, retention, aiLabel, aiNote }: { recording: boolean; ai: boolean; training: boolean; retention: number; aiLabel: string; aiNote: string }) {
  const [state, action] = useActionState(updatePrivacy, null);
  return (
    <ActionForm action={action} className="card p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-navy-900">Privacy and consent</h2>
      {state?.message && <div className="mt-4"><Alert tone="success">{state.message}</Alert></div>}
      {state?.error && <div className="mt-4"><Alert>{state.error}</Alert></div>}
      <div className="mt-2 divide-y divide-line">
        <Toggle name="recording_consent" title="Recording" body="Allow camera and microphone use when you start a recording, and private storage of recordings." defaultChecked={recording} />
        <Toggle name="ai_consent" title="AI processing" body={`Allow your recordings, transcripts and materials to be processed by AI (${aiLabel}) to generate feedback.${aiNote ? ` ${aiNote}` : ""}`} defaultChecked={ai} />
        <Toggle name="training_consent" title="Model improvement" body="Allow JLn SpeakSmart to use your data to improve its coaching. Off by default and never assumed." defaultChecked={training} />
      </div>
      <SelectField
        className="mt-4 max-w-xs"
        label="Keep recordings and documents for"
        name="retention_days"
        options={RETENTION}
        defaultValue={String(retention)}
        hint="Older recordings and documents are deleted automatically."
      />
      <div className="mt-6 flex justify-end">
        <SubmitButton className="btn-primary" pendingText="Saving…">Save privacy settings</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <ActionForm action={action} className="card space-y-4 p-6 sm:p-8" noValidate>
      <h2 className="text-lg font-semibold text-navy-900">Change password</h2>
      {state?.message && <Alert tone="success">{state.message}</Alert>}
      {state?.error && <Alert>{state.error}</Alert>}
      <Field label="Current password" name="current_password" type="password" autoComplete="current-password" error={fe.current_password} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" name="new_password" type="password" autoComplete="new-password" error={fe.new_password} hint="At least 10 characters, with a letter and a number." />
        <Field label="Confirm new password" name="confirm_password" type="password" autoComplete="new-password" error={fe.confirm_password} />
      </div>
      <div className="flex justify-end">
        <SubmitButton className="btn-secondary" pendingText="Updating…">Change password</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, null);
  return (
    <ActionForm action={action} className="card space-y-4 border-red-200 p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-red-700">Delete account</h2>
      <p className="text-sm text-muted">
        This permanently deletes your account, profile, sessions, uploaded documents, recordings, transcripts and reports. It can&apos;t be undone.
      </p>
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label='Type "DELETE" to confirm' name="confirm" autoComplete="off" />
        <Field label="Your password" name="password" type="password" autoComplete="current-password" />
      </div>
      <div className="flex justify-end">
        <SubmitButton className="btn-danger" pendingText="Deleting…">Delete my account</SubmitButton>
      </div>
    </ActionForm>
  );
}
