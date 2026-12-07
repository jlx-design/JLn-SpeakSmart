import clsx from "clsx";
import { scoreBand } from "@/lib/rubrics";

const TONES = {
  teal: "bg-teal-50 text-teal-700",
  brand: "bg-brand-50 text-brand-700",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  muted: "bg-surface text-muted ring-1 ring-line",
};

export function BandBadge({ score }: { score: number | null }) {
  const b = scoreBand(score);
  return <span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold", TONES[b.tone])}>{b.label}</span>;
}

export function ScoreBar({ score }: { score: number | null }) {
  if (score == null) return <div className="h-2 rounded-full bg-[repeating-linear-gradient(45deg,var(--color-line),var(--color-line)_4px,transparent_4px,transparent_8px)]" aria-hidden />;
  const b = scoreBand(score);
  const color = { teal: "bg-teal-500", brand: "bg-brand-500", amber: "bg-amber-400", red: "bg-red-400", muted: "bg-line" }[b.tone];
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden>
      <div className={clsx("h-full rounded-full", color)} style={{ width: `${score}%` }} />
    </div>
  );
}

export function ScoreRing({ score, size = 120 }: { score: number | null; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-line)" strokeWidth="10" />
        {score != null && <circle cx="60" cy="60" r={r} fill="none" stroke="url(#ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />}
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-brand-500)" />
            <stop offset="100%" stopColor="var(--color-teal-400)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {score != null ? (
          <>
            <span className="font-display text-3xl font-bold text-navy-900">{score}</span>
            <span className="text-xs text-muted">out of 100</span>
          </>
        ) : (
          <span className="px-4 text-center text-xs text-muted">Not enough to score</span>
        )}
      </div>
    </div>
  );
}
