import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Briefcase, Lightbulb, Presentation, Sparkles, Target, TrendingDown, TrendingUp } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { getDashboardData, type TypeStats } from "@/lib/queries";
import { TrendChart } from "@/components/app/trend-chart";
import { ScorePill, StatusBadge, TypeBadge } from "@/components/app/session-badges";
import { Alert } from "@/components/ui/form";

export const metadata: Metadata = { title: "Dashboard" };

function Change({ value }: { value: number | null }) {
  if (value == null) return <span className="text-xs text-muted">Needs 2+ scored attempts</span>;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={up ? "inline-flex items-center gap-1 text-xs font-semibold text-teal-600" : "inline-flex items-center gap-1 text-xs font-semibold text-red-600"}>
      <Icon size={14} aria-hidden /> {up ? "+" : ""}{value} since first attempt
    </span>
  );
}

function TypeCard({ type, s }: { type: "interview" | "presentation"; s: TypeStats }) {
  const interview = type === "interview";
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <TypeBadge type={type} />
        <span className="text-sm text-muted">{s.count} session{s.count === 1 ? "" : "s"}</span>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-4">
        <div>
          <dt className="text-xs text-muted">Average</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-navy-900">{s.average ?? "–"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Latest</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-navy-900">{s.latest ?? "–"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Scored</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-navy-900">{s.evaluated}</dd>
        </div>
      </dl>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
        <Change value={s.change} />
        <Link href={`/practice/${type}/new`} className="text-sm font-semibold text-brand-600 hover:underline">
          {interview ? "Practise interview" : "Practise presentation"}
        </Link>
      </div>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user, profile } = await requireOnboarded();
  const sp = await searchParams;
  const data = await getDashboardData(user.id);
  const firstName = (profile.full_name ?? user.name ?? "").split(" ")[0];
  const totalSessions = data.stats.interview.count + data.stats.presentation.count;
  const totalScored = data.stats.interview.evaluated + data.stats.presentation.evaluated;
  const allScores = data.trend.map((t) => t.interview ?? t.presentation).filter((v): v is number => v != null);
  const overallAvg = allScores.length ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : null;
  const latestOverall = allScores.at(-1) ?? null;

  return (
    <>
      {sp.welcome && (
        <div className="mb-6">
          <Alert tone="success">You&apos;re all set. Choose a coach below to start your first practice session.</Alert>
        </div>
      )}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900 sm:text-3xl">Welcome{firstName ? `, ${firstName}` : ""}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/practice/interview/new" className="btn-primary">
            <Briefcase size={16} aria-hidden /> Start Interview Practice
          </Link>
          <Link href="/practice/presentation/new" className="btn-secondary">
            <Presentation size={16} aria-hidden /> Start Presentation Practice
          </Link>
        </div>
      </div>

      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Total practice sessions", totalSessions],
          ["Scored attempts", totalScored],
          ["Average score", overallAvg ?? "–"],
          ["Latest score", latestOverall ?? "–"],
        ].map(([label, value]) => (
          <div key={label as string} className="card p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-navy-900">{value}</p>
          </div>
        ))}
      </section>

      {totalSessions === 0 ? (
        <section className="card mt-6 overflow-hidden">
          <div className="grid gap-8 p-8 md:grid-cols-[1.2fr_1fr] md:p-10">
            <div>
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Sparkles size={24} aria-hidden />
              </span>
              <h2 className="mt-5 text-2xl font-bold text-navy-900">Start your first practice session</h2>
              <p className="mt-3 leading-relaxed text-muted">
                Pick a coach, tell us what you&apos;re preparing for, and add your materials. You&apos;ll then record yourself and receive specific feedback. Your scores and progress will appear here.
              </p>
              <Link href="/practice" className="btn-primary mt-6">
                Choose a coach <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
            <ol className="space-y-3 text-sm">
              {["Choose Interview or Presentation Coach", "Describe the role, audience or occasion", "Upload your CV, job description or outline", "Record, review and get feedback"].map((s, i) => (
                <li key={s} className="flex items-center gap-3 rounded-xl bg-surface p-3.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-brand-600 ring-1 ring-line">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : (
        <>
          <section className="mt-6 grid gap-4 lg:grid-cols-2" aria-label="Interview and presentation statistics">
            <TypeCard type="interview" s={data.stats.interview} />
            <TypeCard type="presentation" s={data.stats.presentation} />
          </section>

          <section className="card mt-6 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-navy-900">Progress over time</h2>
              <p className="text-xs text-muted">Scores are coaching estimates, not objective measures of success.</p>
            </div>
            {data.trend.length >= 1 ? (
              <div className="mt-4">
                <TrendChart data={data.trend} />
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-surface p-6 text-center text-sm text-muted">
                Your progress graph appears once your first recording has been evaluated.
              </p>
            )}
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="card p-6">
              <h2 className="text-lg font-semibold text-navy-900">Recent sessions</h2>
              <ul className="mt-4 divide-y divide-line">
                {data.recent.map((s) => (
                  <li key={s.id}>
                    <Link href={`/sessions/${s.id}`} className="flex items-center justify-between gap-4 py-3.5 hover:opacity-80">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{s.title}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <TypeBadge type={s.session_type} />
                          <StatusBadge status={s.status} />
                          <span className="text-xs text-muted">{new Date(s.created_at).toLocaleDateString("en-GB")}</span>
                        </div>
                      </div>
                      <ScorePill score={s.latest_score} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <div className="space-y-6">
              <section className="card p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-900">
                  <Target size={18} className="text-brand-500" aria-hidden /> Improvement areas
                </h2>
                {data.weakAreas.length ? (
                  <ul className="mt-4 space-y-3">
                    {data.weakAreas.map((w) => (
                      <li key={`${w.session_type}-${w.category}`}>
                        <div className="flex justify-between text-sm">
                          <span>{w.category}</span>
                          <span className="font-semibold">{w.score}</span>
                        </div>
                        <div className="mt-1.5 h-2 rounded-full bg-surface">
                          <div className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-teal-400" style={{ width: `${w.score}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted">Your lowest-scoring categories will appear here after your first evaluated recording.</p>
                )}
              </section>
              <section className="card p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-900">
                  <Lightbulb size={18} className="text-teal-500" aria-hidden /> Recommended practice
                </h2>
                {data.tasks.length ? (
                  <ul className="mt-4 space-y-3">
                    {data.tasks.map((t) => (
                      <li key={t.id} className="rounded-xl bg-surface p-3.5">
                        <p className="text-sm font-medium text-ink">{t.task_title}</p>
                        {t.description && <p className="mt-1 text-xs text-muted">{t.description}</p>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted">Personalised exercises based on your feedback will appear here.</p>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}
