"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction } from "../actions";
import { ActionForm, Alert, Field, SubmitButton } from "@/components/ui/form";

export function SignUpForm() {
  const [state, action] = useActionState(signUpAction, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-3xl font-bold text-navy-900">Create your account</h1>
      <p className="mt-2 text-muted">Start practising for your next interview or presentation.</p>
      <ActionForm action={action} className="mt-8 space-y-4" noValidate>
        {state?.error && <Alert>{state.error}</Alert>}
        <Field label="Full name" name="name" autoComplete="name" required error={fe.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} error={fe.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          error={fe.password}
          hint="At least 10 characters, including a letter and a number."
        />
        <div>
          <label className="flex items-start gap-2.5 text-sm text-muted">
            <input type="checkbox" name="terms" className="mt-0.5 size-4 rounded border-line accent-brand-500" />
            <span>
              I agree to the <Link href="/terms" className="font-medium text-brand-600 hover:underline">terms</Link> and{" "}
              <Link href="/privacy" className="font-medium text-brand-600 hover:underline">privacy policy</Link>.
            </span>
          </label>
          {fe.terms && <p className="mt-1.5 text-sm text-red-600">{fe.terms}</p>}
        </div>
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link>
      </p>
    </>
  );
}
