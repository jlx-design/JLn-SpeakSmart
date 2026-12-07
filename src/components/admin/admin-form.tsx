"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

/** A small form for admin server actions that shows the result inline and keeps the values. */
export function AdminForm({
  action,
  children,
  submitLabel = "Save",
  className,
}: {
  action: (fd: FormData) => Promise<{ error?: string; message?: string }>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ error?: string; message?: string } | null>(null);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => setResult(await action(fd)));
      }}
    >
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <Loader2 size={16} className="animate-spin" aria-hidden />} {submitLabel}
        </button>
        {result?.message && <span role="status" className="text-sm text-teal-700">{result.message}</span>}
        {result?.error && <span role="alert" className="text-sm text-red-700">{result.error}</span>}
      </div>
    </form>
  );
}
