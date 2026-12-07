import clsx from "clsx";
import { Briefcase, Presentation } from "lucide-react";

export function TypeBadge({ type }: { type: string }) {
  const interview = type === "interview";
  const Icon = interview ? Briefcase : Presentation;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", interview ? "bg-brand-50 text-brand-700" : "bg-teal-50 text-teal-700")}>
      <Icon size={13} aria-hidden /> {interview ? "Interview" : "Presentation"}
    </span>
  );
}

const STATUS: Record<string, [string, string]> = {
  draft: ["Draft", "bg-surface text-muted ring-1 ring-line"],
  ready: ["Ready to record", "bg-brand-50 text-brand-700"],
  recording: ["Recording", "bg-amber-50 text-amber-700"],
  processing: ["Analysing", "bg-amber-50 text-amber-700"],
  completed: ["Completed", "bg-teal-50 text-teal-700"],
  failed: ["Needs attention", "bg-red-50 text-red-700"],
};

export function StatusBadge({ status }: { status: string }) {
  const [label, cls] = STATUS[status] ?? [status, "bg-surface text-muted"];
  return <span className={clsx("rounded-full px-2.5 py-1 text-xs font-medium", cls)}>{label}</span>;
}

export function ScorePill({ score }: { score: number | null }) {
  if (score == null) return <span className="text-sm text-muted">Not scored yet</span>;
  return <span className="font-display text-lg font-bold text-navy-900">{score}<span className="text-xs font-medium text-muted">/100</span></span>;
}
