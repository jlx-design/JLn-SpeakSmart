"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "../actions";
import { ActionForm, Alert, Field, SubmitButton } from "@/components/ui/form";

export function LoginForm({ notice, defaultEmail, next }: { notice?: string; defaultEmail?: string; next?: string }) {
  const [state, action] = useActionState(signInAction, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-3xl font-bold text-navy-900">Welcome back</h1>
      <p className="mt-2 text-muted">Log in to continue your practice.</p>
      <ActionForm action={action} className="mt-8 space-y-4" noValidate>
        {notice && !state && <Alert tone="success">{notice}</Alert>}
        {state?.error && <Alert>{state.error}</Alert>}
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.email ?? defaultEmail} error={fe.email} />
        <div>
          <Field label="Password" name="password" type="password" autoComplete="current-password" required error={fe.password} />
          <div className="mt-2 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-brand-600 hover:underline">Forgot password?</Link>
          </div>
        </div>
        <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-muted">
        New to JLn SpeakSmart? <Link href="/signup" className="font-semibold text-brand-600 hover:underline">Create an account</Link>
      </p>
    </>
  );
}
