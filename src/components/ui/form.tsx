"use client";

import { createContext, use, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import clsx from "clsx";

const PendingContext = createContext<boolean | null>(null);

/**
 * A form that submits to a server action without React's automatic reset,
 * so what the person typed stays in place when the server returns an error.
 */
export function ActionForm({
  action,
  children,
  ...props
}: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & { action: (formData: FormData) => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <PendingContext value={pending}>
      <form
        {...props}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
      >
        {children}
      </form>
    </PendingContext>
  );
}

/** Shows a server error until the person edits the field, then hides it. */
function useFieldError(error?: string) {
  const [prev, setPrev] = useState(error);
  const [hidden, setHidden] = useState(false);
  if (error !== prev) {
    setPrev(error);
    setHidden(false);
  }
  return [hidden ? undefined : error, () => setHidden(true)] as const;
}

export function Field({
  label,
  name,
  error,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; error?: string; hint?: string }) {
  const id = props.id ?? name;
  const [shown, clear] = useFieldError(error);
  error = shown;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id}
        name={name}
        className={clsx("input", error && "border-red-400 focus:border-red-400 focus:ring-red-100")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...props}
        onChange={(e) => {
          clear();
          props.onChange?.(e);
        }}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function SelectField({
  label,
  name,
  options,
  error,
  hint,
  placeholder,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  name: string;
  options: readonly (readonly [string, string])[];
  error?: string;
  hint?: string;
  placeholder?: string;
}) {
  const id = props.id ?? name;
  const [shown, clear] = useFieldError(error);
  error = shown;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <select
        id={id}
        name={name}
        className={clsx("input appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9", error && "border-red-400")}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2356637f' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
        aria-invalid={error ? true : undefined}
        {...props}
        onChange={(e) => {
          clear();
          props.onChange?.(e);
        }}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
      {error ? <p className="mt-1.5 text-sm text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function TextAreaField({
  label,
  name,
  error,
  hint,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; name: string; error?: string; hint?: string }) {
  const id = props.id ?? name;
  const [shown, clear] = useFieldError(error);
  error = shown;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <textarea id={id} name={name} className={clsx("input min-h-24", error && "border-red-400")} aria-invalid={error ? true : undefined} {...props} onChange={(e) => { clear(); props.onChange?.(e); }} />
      {error ? <p className="mt-1.5 text-sm text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingText,
  className = "btn-primary w-full",
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const status = useFormStatus();
  const ctx = use(PendingContext);
  const pending = ctx ?? status.pending;
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {pending ? pendingText ?? "Please wait…" : children}
    </button>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-teal-100 bg-teal-50 text-teal-700",
    info: "border-brand-100 bg-brand-50 text-brand-700",
  }[tone];
  const Icon = tone === "error" ? AlertCircle : CheckCircle2;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={clsx("flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm", styles)}>
      <Icon size={18} className="mt-px shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
