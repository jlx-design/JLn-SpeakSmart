import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";
import { getAiConfig } from "@/lib/settings";
import { PROVIDERS } from "@/lib/ai/client";

export const metadata: Metadata = { title: "Admin: AI monitoring" };

const LABELS: Record<string, string> = {
  question_generation: "Question generation",
  follow_up: "Follow-up questions",
  outline_analysis: "Outline review",
  transcription: "Transcription",
  evaluation: "Evaluation",
  coach: "Coach",
  extraction: "Extraction",
};

export default async function AdminAi() {
  // Job metadata only (type, status, timing, error code). Prompts and outputs are never stored here.
  const [byType, recentFailures, reports, cfg] = await Promise.all([
    sql`
      select job_type, count(*)::int as total, count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where status = 'running')::int as running, round(avg(duration_ms) filter (where status = 'succeeded'))::int as avg_ms
      from ai_jobs where created_at > now() - interval '7 days' group by job_type order by total desc`,
    sql`select job_type, model, error_code, created_at from ai_jobs where status = 'failed' order by created_at desc limit 20`,
    sql`
      select count(*)::int as total, count(*) filter (where status = 'completed')::int as completed,
        count(*) filter (where status = 'failed')::int as failed, count(*) filter (where status in ('queued','running'))::int as in_progress
      from evaluations where created_at > now() - interval '7 days'`,
    getAiConfig(),
  ]);
  const r = reports[0];
  return (
    <>
      <PageHeader title="AI monitoring" intro="Last 7 days. Only metadata is recorded; prompts, transcripts and outputs are not shown." />
      <section className="card mb-6 p-6 text-sm">
        <h2 className="font-semibold text-navy-900">Current configuration</h2>
        {cfg.provider ? (
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            <div><dt className="text-muted">Provider</dt><dd className="font-medium">{PROVIDERS[cfg.provider].label}</dd></div>
            <div><dt className="text-muted">Transcription</dt><dd className="font-medium">{cfg.transcribeProvider ? PROVIDERS[cfg.transcribeProvider].label : "–"} · {cfg.models.transcription}</dd></div>
            <div><dt className="text-muted">Evaluation model</dt><dd className="font-medium">{cfg.models.evaluation}</dd></div>
            <div><dt className="text-muted">Coach model</dt><dd className="font-medium">{cfg.models.coach}</dd></div>
            <div><dt className="text-muted">Video frames</dt><dd className="font-medium">{cfg.vision ? "Used" : "Not supported by this provider"}</dd></div>
          </dl>
        ) : (
          <p className="mt-2 text-amber-700">Awaiting configuration: no AI key is set.</p>
        )}
      </section>
      <section className="mb-6 grid gap-4 sm:grid-cols-4">
        {([["Reports started", r.total], ["Completed", r.completed], ["Failed", r.failed], ["In progress", r.in_progress]] as [string, unknown][]).map(([k, v]) => (
          <div key={String(k)} className="card p-5">
            <p className="text-sm text-muted">{k}</p>
            <p className="mt-2 font-display text-3xl font-bold text-navy-900">{String(v)}</p>
          </div>
        ))}
      </section>
      <section className="card mb-6 overflow-x-auto p-6">
        <h2 className="font-semibold text-navy-900">AI calls by type</h2>
        <table className="mt-3 w-full min-w-[28rem] text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-medium">Type</th><th className="py-2 text-right font-medium">Calls</th><th className="py-2 text-right font-medium">Failed</th><th className="py-2 text-right font-medium">Failure rate</th><th className="py-2 text-right font-medium">Avg time</th></tr></thead>
          <tbody className="divide-y divide-line">
            {byType.map((t) => (
              <tr key={String(t.job_type)}>
                <td className="py-2">{LABELS[String(t.job_type)] ?? String(t.job_type)}</td>
                <td className="py-2 text-right tabular-nums">{Number(t.total)}</td>
                <td className="py-2 text-right tabular-nums">{Number(t.failed)}</td>
                <td className="py-2 text-right tabular-nums">{Number(t.total) ? Math.round((Number(t.failed) / Number(t.total)) * 100) : 0}%</td>
                <td className="py-2 text-right tabular-nums">{t.avg_ms != null ? `${(Number(t.avg_ms) / 1000).toFixed(1)} s` : "–"}</td>
              </tr>
            ))}
            {!byType.length && <tr><td colSpan={5} className="py-3 text-muted">No AI calls yet.</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="card overflow-x-auto p-6">
        <h2 className="font-semibold text-navy-900">Recent failures</h2>
        <table className="mt-3 w-full min-w-[28rem] text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-medium">When</th><th className="py-2 font-medium">Type</th><th className="py-2 font-medium">Model</th><th className="py-2 font-medium">Error</th></tr></thead>
          <tbody className="divide-y divide-line">
            {recentFailures.map((f, i) => (
              <tr key={i}>
                <td className="py-2">{new Date(String(f.created_at)).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="py-2">{LABELS[String(f.job_type)] ?? String(f.job_type)}</td>
                <td className="py-2">{String(f.model ?? "")}</td>
                <td className="py-2 font-mono text-xs">{String(f.error_code ?? "")}</td>
              </tr>
            ))}
            {!recentFailures.length && <tr><td colSpan={4} className="py-3 text-muted">No failures.</td></tr>}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted">401 means the key is wrong, 429 means a usage limit was reached, 404 usually means the model name is wrong.</p>
      </section>
    </>
  );
}
