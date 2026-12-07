"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, Check, Loader2, RotateCcw } from "lucide-react";
import { REPORT_STAGES } from "@/lib/rubrics";
import { postJson } from "@/lib/client/media";

type Status = { status: string; stage: string; error_message: string | null };

export function ReportProgress({ id, initial }: { id: string; initial: Status }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    if (s.status === "failed" || s.status === "completed") {
      if (s.status === "completed") router.refresh();
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/reports/${id}`, { cache: "no-store" });
        if (res.ok) setS(await res.json());
        else setS((p) => ({ ...p })); // keep polling
      } catch {
        setS((p) => ({ ...p }));
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [s, id, router]);

  const retry = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      await postJson(`/api/reports/${id}/retry`);
      setS({ status: "queued", stage: s.stage, error_message: null });
    } catch (err) {
      setRetryError((err as Error).message);
    } finally {
      setRetrying(false);
    }
  };

  const currentIndex = REPORT_STAGES.findIndex(([k]) => k === s.stage);
  return (
    <div className="card mx-auto max-w-lg p-6 sm:p-8">
      <h2 className="text-lg font-semibold text-navy-900">{s.status === "failed" ? "Your report needs attention" : "Preparing your report"}</h2>
      <p className="mt-1 text-sm text-muted">
        {s.status === "failed" ? "Something stopped the analysis. Your recording is safe." : "This usually takes under a minute. You can leave this page and come back."}
      </p>
      <ol className="mt-6 space-y-3">
        {REPORT_STAGES.map(([key, label], i) => {
          const done = i === 0 || i < currentIndex || s.status === "completed";
          const active = i === currentIndex && s.status !== "completed";
          const failed = active && s.status === "failed";
          return (
            <li key={key} className="flex items-center gap-3">
              <span
                className={clsx(
                  "flex size-7 items-center justify-center rounded-full text-xs",
                  failed ? "bg-red-100 text-red-700" : done ? "bg-teal-100 text-teal-700" : active ? "bg-brand-100 text-brand-700" : "bg-surface text-muted ring-1 ring-line",
                )}
              >
                {failed ? <AlertTriangle size={14} aria-hidden /> : done ? <Check size={14} aria-hidden /> : active ? <Loader2 size={14} className="animate-spin" aria-hidden /> : i + 1}
              </span>
              <span className={clsx("text-sm", active ? "font-semibold text-ink" : done ? "text-ink" : "text-muted")}>{label}</span>
            </li>
          );
        })}
      </ol>
      {s.status === "failed" && (
        <div className="mt-6 space-y-3">
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{s.error_message ?? "Something went wrong."}</p>
          <button type="button" className="btn btn-primary" onClick={retry} disabled={retrying}>
            {retrying ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <RotateCcw size={16} aria-hidden />} Retry
          </button>
          {retryError && <p className="text-sm text-red-700">{retryError}</p>}
        </div>
      )}
    </div>
  );
}
