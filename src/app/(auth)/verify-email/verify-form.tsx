"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { resendVerificationAction, verifyEmailAction } from "../actions";
import { ActionForm, Alert, Field, SubmitButton } from "@/components/ui/form";

export function VerifyForm({ email }: { email: string }) {
  const [state, action] = useActionState(verifyEmailAction, null);
  const [resend, resendAction] = useActionState(resendVerificationAction, null);
  if (!email) {
    return (
      <Alert>
        We don&apos;t know which email to verify. <Link href="/signup" className="font-semibold underline">Sign up</Link> or{" "}
        <Link href="/login" className="font-semibold underline">log in</Link> again.
      </Alert>
    );
  }
  return (
    <>
      <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <MailCheck size={24} aria-hidden />
      </div>
      <h1 className="mt-5 text-3xl font-bold text-navy-900">Check your email</h1>
      <p className="mt-2 text-muted">
        We sent a 6-digit code to <span className="font-semibold text-ink">{email}</span>. Enter it below to verify your account. The code expires in 15 minutes.
      </p>
      <ActionForm action={action} className="mt-8 space-y-4" noValidate>
        {state?.error && <Alert>{state.error}</Alert>}
        {resend?.message && <Alert tone="success">{resend.message}</Alert>}
        {resend?.error && <Alert>{resend.error}</Alert>}
        <input type="hidden" name="email" value={email} />
        <Field
          label="Verification code"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          className="[&_input]:text-center [&_input]:text-xl [&_input]:tracking-[0.5em]"
          error={state?.fieldErrors?.otp}
        />
        <SubmitButton pendingText="Verifying…">Verify email</SubmitButton>
      </ActionForm>
      <ActionForm action={resendAction} className="mt-4 text-center">
        <input type="hidden" name="email" value={email} />
        <SubmitButton className="btn-ghost" pendingText="Sending…">Didn&apos;t get it? Send a new code</SubmitButton>
      </ActionForm>
    </>
  );
}
