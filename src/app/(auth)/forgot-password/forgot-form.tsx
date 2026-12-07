"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestResetAction, resetPasswordAction } from "../actions";
import { ActionForm, Alert, Field, SubmitButton } from "@/components/ui/form";

export function ForgotForm() {
  const [req, requestAction] = useActionState(requestResetAction, null);
  const [reset, resetAction] = useActionState(resetPasswordAction, null);
  const email = reset?.email ?? req?.email;
  const codeSent = Boolean(req?.message || reset);

  return (
    <>
      <h1 className="text-3xl font-bold text-navy-900">Reset your password</h1>
      {!codeSent ? (
        <>
          <p className="mt-2 text-muted">Enter your account email and we&apos;ll send you a 6-digit reset code.</p>
          <ActionForm action={requestAction} className="mt-8 space-y-4" noValidate>
            {req?.error && <Alert>{req.error}</Alert>}
            <Field label="Email" name="email" type="email" autoComplete="email" required error={req?.fieldErrors?.email} />
            <SubmitButton pendingText="Sending code…">Send reset code</SubmitButton>
          </ActionForm>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted">
            If an account exists for <span className="font-semibold text-ink">{email}</span>, a reset code is on its way. Enter it with your new password.
          </p>
          <ActionForm action={resetAction} className="mt-8 space-y-4" noValidate>
            {reset?.error && <Alert>{reset.error}</Alert>}
            <input type="hidden" name="email" value={email} />
            <Field label="Reset code" name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={reset?.fieldErrors?.otp} />
            <Field
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              error={reset?.fieldErrors?.password}
              hint="At least 10 characters, including a letter and a number."
            />
            <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required error={reset?.fieldErrors?.confirm} />
            <SubmitButton pendingText="Resetting…">Reset password</SubmitButton>
          </ActionForm>
        </>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        Remembered it? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Back to log in</Link>
      </p>
    </>
  );
}
