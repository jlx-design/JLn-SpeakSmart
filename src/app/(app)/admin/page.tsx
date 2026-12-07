import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/dal";
import { sql } from "@/lib/db";
import { integrations } from "@/lib/config";
import { PROVIDERS, activeProvider, transcriptionProvider } from "@/lib/ai/client";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  // Aggregate counts only. No recordings, documents or transcripts are read here.
  const [stats] = await sql`
    select
      (select count(*)::int from profiles) as users,
      (select count(*)::int from profiles where onboarded_at is not null) as onboarded,
      (select count(distinct user_id)::int from usage_events where created_at > now() - interval '30 days') as active_30d,
      (select count(*)::int from preparation_sessions) as sessions,
      (select count(*)::int from preparation_sessions where session_type = 'interview') as interview,
      (select count(*)::int from preparation_sessions where session_type = 'presentation') as presentation,
      (select count(*)::int from ai_jobs where status = 'failed' and created_at > now() - interval '30 days') as ai_failures`;
  const plans = await sql`select p.name, count(pr.id)::int as n from plans p left join profiles pr on pr.plan_id = p.id group by p.id, p.name, p.sort_order order by p.sort_order`;
  const signups = await sql`
    select to_char(d, 'DD Mon') as day, (select count(*)::int from profiles where created_at::date = d::date) as n
    from generate_series(current_date - 13, current_date, interval '1 day') d`;

  const tiles = [
    ["Registered users", stats.users],
    ["Completed onboarding", stats.onboarded],
    ["Active users (30 days)", stats.active_30d],
    ["Practice sessions", stats.sessions],
    ["Interview sessions", stats.interview],
    ["Presentation sessions", stats.presentation],
    ["AI failures (30 days)", stats.ai_failures],
  ] as const;
  const status = [
    ["Database", integrations.database()],
    ["Sign-in", integrations.auth()],
    ["File storage", integrations.storage()],
    ["AI service", integrations.ai()],
  ] as const;
  const provider = activeProvider();
  const tProvider = transcriptionProvider();
  const max = Math.max(1, ...signups.map((s) => Number(s.n)));

  return (
    <>
      <PageHeader title="Admin overview" intro="Platform-wide counts. Private recordings, documents and transcripts are never shown here." />
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="card p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-navy-900">{String(value)}</p>
          </div>
        ))}
      </section>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy-900">New users, last 14 days</h2>
          <div className="mt-6 flex h-40 items-end gap-1.5" role="img" aria-label={signups.map((s) => `${s.day}: ${s.n}`).join(", ")}>
            {signups.map((s) => (
              <div key={String(s.day)} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="w-full rounded-t-md bg-gradient-to-t from-brand-500 to-teal-400" style={{ height: `${(Number(s.n) / max) * 100}%`, minHeight: Number(s.n) ? 4 : 1 }} />
                <span className="hidden text-[10px] text-muted sm:block">{String(s.day).split(" ")[0]}</span>
              </div>
            ))}
          </div>
        </section>
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-semibold text-navy-900">Users by plan</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {plans.map((p) => (
                <li key={String(p.name)} className="flex justify-between"><span>{String(p.name)}</span><span className="font-semibold">{String(p.n)}</span></li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Payments are not integrated yet. Everyone is on Free.</p>
          </section>
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-semibold text-navy-900"><ShieldCheck size={18} className="text-teal-500" aria-hidden /> Integrations</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {status.map(([name, ok]) => (
                <li key={name} className="flex justify-between">
                  <span>{name}</span>
                  <span className={ok ? "font-medium text-teal-600" : "font-medium text-amber-600"}>{ok ? "Configured" : "Awaiting configuration"}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              {provider
                ? `AI: ${PROVIDERS[provider].label}${tProvider && tProvider !== provider ? `, transcription: ${PROVIDERS[tProvider].label}` : ""}.`
                : "Add GEMINI_API_KEY, GROQ_API_KEY or OPENAI_API_KEY in the hosting settings to turn on AI."}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
