import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { stripInvisible } from "@/lib/validation";
import { PageHeader } from "@/components/app/page-header";
import { ScorePill, StatusBadge, TypeBadge } from "@/components/app/session-badges";
import { Alert } from "@/components/ui/form";

export const metadata: Metadata = { title: "History" };

const FILTERS = [
  ["all", "All"],
  ["interview", "Interviews"],
  ["presentation", "Presentations"],
] as const;

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ type?: string; deleted?: string }> }) {
  const { user } = await requireOnboarded();
  const sp = await searchParams;
  const type = sp.type === "interview" || sp.type === "presentation" ? sp.type : null;
  const rows = await sql`
    select s.id, s.session_type, s.title, s.status, s.created_at,
      (select count(*)::int from recordings r where r.session_id = s.id and r.status <> 'uploading') as recordings,
      (select count(*)::int from evaluations e where e.session_id = s.id and e.status = 'completed') as reports,
      (select overall_score from evaluations e where e.session_id = s.id and e.status = 'completed' order by created_at desc limit 1) as latest_score,
      (select max(overall_score) from evaluations e where e.session_id = s.id and e.status = 'completed') as best_score
    from preparation_sessions s
    where s.user_id = ${user.id} and (${type}::session_type is null or s.session_type = ${type}::session_type)
    order by s.created_at desc limit 200`;

  return (
    <>
      <PageHeader title="History" intro="Every practice session, recording and report you've created." actions={<Link href="/practice" className="btn btn-primary"><Plus size={16} aria-hidden /> New session</Link>} />
      {sp.deleted && <div className="mb-6"><Alert tone="success">The session and its files were deleted.</Alert></div>}
      <div className="mb-5 flex gap-2" role="tablist">
        {FILTERS.map(([v, l]) => {
          const active = (type ?? "all") === v;
          return (
            <Link key={v} href={v === "all" ? "/history" : `/history?type=${v}`} role="tab" aria-selected={active} className={clsx("rounded-full px-4 py-2 text-sm font-medium", active ? "bg-navy-900 text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink")}>
              {l}
            </Link>
          );
        })}
      </div>
      {rows.length ? (
        <ul className="card divide-y divide-line">
          {rows.map((s) => (
            <li key={String(s.id)}>
              <Link href={`/sessions/${s.id}`} className="flex flex-wrap items-center gap-4 p-4 hover:bg-surface sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <TypeBadge type={String(s.session_type)} />
                    <StatusBadge status={String(s.status)} />
                  </div>
                  <p className="mt-2 truncate font-medium text-ink">{stripInvisible(String(s.title))}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {new Date(String(s.created_at)).toLocaleDateString("en-GB", { dateStyle: "medium" })} · {Number(s.recordings)} recording{Number(s.recordings) === 1 ? "" : "s"} · {Number(s.reports)} report{Number(s.reports) === 1 ? "" : "s"}
                    {s.best_score != null && Number(s.reports) > 1 ? ` · best ${s.best_score}` : ""}
                  </p>
                </div>
                <ScorePill score={(s.latest_score as number | null) ?? null} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card p-8 text-center">
          <p className="text-ink">No sessions yet.</p>
          <Link href="/practice" className="btn btn-primary mt-4">Start your first practice</Link>
        </div>
      )}
    </>
  );
}
