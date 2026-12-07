import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { getDashboardData } from "@/lib/queries";
import { rubricFor } from "@/lib/rubrics";
import { PageHeader } from "@/components/app/page-header";
import { TrendChart } from "@/components/app/trend-chart";
import { ScoreBar } from "@/components/app/score";

export const metadata: Metadata = { title: "Progress" };

type Row = { session_type: string; created_at: string; overall_score: number | null; category_scores: { key: string; score: number | null; assessed: boolean }[]; metrics: { words_per_minute?: number | null; fillers_per_minute?: number | null } };

function avg(nums: number[]) {
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
}

export default async function ProgressPage() {
  const { user } = await requireOnboarded();
  const [{ trend, stats }, rows] = await Promise.all([
    getDashboardData(user.id),
    sql`select session_type, created_at, overall_score, category_scores, metrics from evaluations
        where user_id = ${user.id} and status = 'completed' order by created_at asc limit 200`,
  ]);
  const evals = rows as unknown as Row[];

  const byType = (["interview", "presentation"] as const).map((type) => {
    const list = evals.filter((e) => e.session_type === type);
    const window = Math.min(3, Math.floor(list.length / 2)) || 1;
    const categories = rubricFor(type).map((r) => {
      const scores = list.map((e) => e.category_scores.find((c) => c.key === r.key && c.assessed)?.score).filter((s): s is number => typeof s === "number");
      const first = list.length >= 2 ? avg(scores.slice(0, window)) : null;
      const last = list.length >= 2 ? avg(scores.slice(-window)) : null;
      return { ...r, average: avg(scores), n: scores.length, change: first != null && last != null && scores.length >= 2 ? last - first : null };
    });
    const recent = list.slice(-8).reverse();
    return { type, list, categories, recent };
  });

  const hasAny = evals.length > 0;

  return (
    <>
      <PageHeader title="Progress" intro="How your scores and delivery are changing over time." />
      {!hasAny ? (
        <div className="card p-8 text-center">
          <p className="text-ink">Complete your first report to start tracking progress.</p>
          <Link href="/practice" className="btn btn-primary mt-4">Start practising</Link>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-semibold text-navy-900">Overall score over time</h2>
            <div className="mt-4"><TrendChart data={trend} /></div>
          </section>

          {byType.filter((t) => t.list.length).map((t) => (
            <section key={t.type} className="card p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-navy-900">{t.type === "interview" ? "Interview" : "Presentation"} skills</h2>
                <p className="text-sm text-muted">
                  {t.list.length} report{t.list.length === 1 ? "" : "s"} · average {stats[t.type].average ?? "–"}
                  {stats[t.type].change != null ? ` · ${stats[t.type].change! >= 0 ? "+" : ""}${stats[t.type].change} since your first` : ""}
                </p>
              </div>
              <ul className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
                {t.categories.map((c) => (
                  <li key={c.key}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-ink">{c.label}</span>
                      <span className="flex items-center gap-1.5 tabular-nums text-muted">
                        {c.average ?? "Not assessed"}
                        {c.change != null &&
                          (c.change > 0 ? (
                            <span className="inline-flex items-center text-teal-700"><ArrowUpRight size={14} aria-hidden />{c.change}</span>
                          ) : c.change < 0 ? (
                            <span className="inline-flex items-center text-red-700"><ArrowDownRight size={14} aria-hidden />{Math.abs(c.change)}</span>
                          ) : (
                            <Minus size={14} aria-label="No change" />
                          ))}
                      </span>
                    </div>
                    <div className="mt-1.5"><ScoreBar score={c.average} /></div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted">Average across all reports. Arrows compare your most recent reports with your earliest ones.</p>

              <div className="mt-6 overflow-x-auto">
                <h3 className="text-sm font-semibold text-navy-900">Delivery in recent reports</h3>
                <table className="mt-2 w-full min-w-[20rem] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 font-medium">Date</th>
                      <th className="py-2 text-right font-medium">Score</th>
                      <th className="py-2 text-right font-medium">Words/min</th>
                      <th className="py-2 text-right font-medium">Fillers/min</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {t.recent.map((e, i) => (
                      <tr key={i}>
                        <td className="py-2">{new Date(e.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td>
                        <td className="py-2 text-right tabular-nums">{e.overall_score ?? "–"}</td>
                        <td className="py-2 text-right tabular-nums">{e.metrics?.words_per_minute ?? "–"}</td>
                        <td className="py-2 text-right tabular-nums">{e.metrics?.fillers_per_minute ?? "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
