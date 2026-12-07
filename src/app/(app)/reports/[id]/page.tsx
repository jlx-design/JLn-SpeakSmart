import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Lightbulb, MessageCircle, Sparkles, ThumbsUp, Target, Eye, Mic } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { failStaleJobs } from "@/lib/pipeline";
import { rubricFor, type CategoryResult, type ReportFeedback } from "@/lib/rubrics";
import type { SpeechMetrics } from "@/lib/metrics";
import { stripInvisible } from "@/lib/validation";
import { formatClock } from "@/lib/client/media";
import { TypeBadge } from "@/components/app/session-badges";
import { BandBadge, ScoreBar, ScoreRing } from "@/components/app/score";
import { ReportProgress } from "./progress";

export const metadata: Metadata = { title: "Performance report" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireOnboarded();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await failStaleJobs(user.id);
  const rows = await sql`
    select e.*, s.title, s.configuration, s.id as sid from evaluations e join preparation_sessions s on s.id = e.session_id
    where e.id = ${id} and e.user_id = ${user.id}`;
  const ev = rows[0];
  if (!ev) notFound();
  const type = String(ev.session_type);

  const back = (
    <Link href={`/sessions/${ev.sid}`} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ArrowLeft size={16} aria-hidden /> {stripInvisible(String(ev.title))}
    </Link>
  );

  if (ev.status !== "completed") {
    return (
      <>
        {back}
        <ReportProgress id={id} initial={{ status: String(ev.status), stage: String(ev.stage), error_message: (ev.error_message as string) ?? null }} />
      </>
    );
  }

  const categories = (ev.category_scores as CategoryResult[]) ?? [];
  const fb = (ev.detailed_feedback ?? {}) as ReportFeedback & { frames_used?: number };
  const strengths = (ev.strengths as ReportFeedback["strengths"]) ?? [];
  const improvements = (ev.improvements as ReportFeedback["improvements"]) ?? [];
  const m = (ev.metrics ?? {}) as Partial<SpeechMetrics>;
  const rubric = rubricFor(type);
  const labelOf = (k: string) => rubric.find((r) => r.key === k)?.label ?? k;
  const overall = (ev.overall_score as number | null) ?? null;

  const [tasks, transcripts] = await Promise.all([
    sql`select id, task_title, description, completed from practice_tasks where evaluation_id = ${id} and user_id = ${user.id} order by created_at`,
    sql`select t.transcript_text, q.question from transcripts t join recordings r on r.id = t.recording_id
        left join session_questions q on q.id = r.question_id
        where t.user_id = ${user.id} and r.id = any(${(ev.recording_ids as string[]) ?? []}::uuid[]) order by q.position nulls first`,
  ]);

  return (
    <>
      {back}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <TypeBadge type={type} />
          <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">Performance report</h1>
          <p className="mt-1 text-sm text-muted">{new Date(String(ev.created_at)).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/reports/${id}/pdf`} className="btn btn-secondary"><Download size={16} aria-hidden /> Download PDF</a>
          <Link href={`/coach?report=${id}`} className="btn btn-secondary"><MessageCircle size={16} aria-hidden /> Ask the coach</Link>
          <Link href={`/sessions/${ev.sid}${type === "interview" ? "" : "/record"}`} className="btn btn-primary"><Sparkles size={16} aria-hidden /> Practise again</Link>
        </div>
      </div>

      <section className="card grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex flex-col items-center gap-2">
          <ScoreRing score={overall} />
          <BandBadge score={overall} />
        </div>
        <div>
          <h2 className="font-semibold text-navy-900">Summary</h2>
          <p className="mt-2 text-ink">{fb.summary}</p>
          {fb.next_focus && (
            <p className="mt-3 flex gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-900">
              <Target size={16} className="mt-0.5 shrink-0 text-brand-600" aria-hidden />
              <span><strong>Focus next:</strong> {fb.next_focus}</span>
            </p>
          )}
          <p className="mt-3 text-xs text-muted">
            Scores are AI coaching estimates to guide practice, not official assessments. The overall score is the average of the categories that could be assessed. Accents are never scored.
          </p>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="card p-6">
          <h2 className="font-semibold text-navy-900">Category scores</h2>
          <ul className="mt-4 space-y-5">
            {categories.map((c) => (
              <li key={c.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-ink">{c.label ?? labelOf(c.key)}</span>
                  <span className="text-sm tabular-nums text-muted">{c.assessed && c.score != null ? `${c.score}/100` : "Not assessed"}</span>
                </div>
                <div className="mt-1.5"><ScoreBar score={c.assessed ? c.score : null} /></div>
                {c.feedback && <p className="mt-2 text-sm text-ink">{c.feedback}</p>}
                {c.evidence && <p className="mt-1 border-l-2 border-brand-200 pl-3 text-sm italic text-muted">{c.evidence}</p>}
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-semibold text-navy-900"><Mic size={16} aria-hidden /> Speech measurements</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {[
                ["Speaking time", m.duration_seconds ? formatClock(m.duration_seconds) : "Not measured"],
                ["Pace", m.words_per_minute ? `${m.words_per_minute} words/min` : "Not measured"],
                ["Words", m.word_count ?? "–"],
                ["Filler words", m.filler_count != null ? `${m.filler_count}${m.fillers_per_minute != null ? ` (${m.fillers_per_minute}/min)` : ""}` : "–"],
                ["Long pauses", m.timestamps_available ? `${m.long_pauses ?? 0}` : "Not measured"],
                ["Longest pause", m.timestamps_available && m.longest_pause_seconds != null ? `${m.longest_pause_seconds} s` : "Not measured"],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-xl bg-surface p-3">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {m.filler_breakdown && Object.keys(m.filler_breakdown).length > 0 && (
              <p className="mt-3 text-xs text-muted">Fillers: {Object.entries(m.filler_breakdown).map(([k, v]) => `"${k}" ×${v}`).join(", ")}</p>
            )}
            <p className="mt-3 text-xs text-muted">A comfortable pace for most listeners is about 120 to 160 words per minute.</p>
          </section>

          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-semibold text-teal-700"><ThumbsUp size={16} aria-hidden /> Strengths</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {strengths.map((s, i) => (
                <li key={i}>
                  <p className="font-medium text-ink">{s.title}</p>
                  <p className="text-muted">{s.detail}</p>
                  {s.evidence && <p className="mt-1 italic text-muted">“{s.evidence}”</p>}
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-6">
            <h2 className="flex items-center gap-2 font-semibold text-amber-800"><Lightbulb size={16} aria-hidden /> Areas to improve</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {improvements.map((s, i) => (
                <li key={i}>
                  <p className="font-medium text-ink">{s.title}</p>
                  <p className="text-muted">{s.detail}</p>
                  {s.suggestion && <p className="mt-1 text-ink"><strong>Try:</strong> {s.suggestion}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {type === "interview" && fb.answers?.length > 0 && (
        <section className="card mt-6 p-6">
          <h2 className="font-semibold text-navy-900">Answer by answer</h2>
          <ol className="mt-4 space-y-5">
            {fb.answers.map((a, i) => (
              <li key={i} className="rounded-xl border border-line p-4">
                <p className="font-medium text-ink">{a.question}</p>
                {a.star_applicable && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(["situation", "task", "action", "result"] as const).map((k) => (
                      <span key={k} className={a.star[k] ? "rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700" : "rounded-full bg-surface px-2.5 py-0.5 text-xs text-muted ring-1 ring-line line-through"}>
                        {k[0].toUpperCase() + k.slice(1)}
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-3 text-sm text-ink">{a.feedback}</p>
                {a.stronger_answer && (
                  <details className="mt-3 rounded-lg bg-surface p-3 text-sm">
                    <summary className="cursor-pointer font-medium text-brand-700">Stronger answer outline</summary>
                    <p className="mt-2 whitespace-pre-line text-ink">{a.stronger_answer}</p>
                    <p className="mt-2 text-xs text-muted">Built only from what you said. Replace anything in [brackets] with your own real details.</p>
                  </details>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {fb.better_phrasing?.length > 0 && (
          <section className="card p-6">
            <h2 className="font-semibold text-navy-900">Stronger wording</h2>
            <ul className="mt-4 space-y-4 text-sm">
              {fb.better_phrasing.map((p, i) => (
                <li key={i}>
                  <p className="text-muted line-through decoration-red-300">{p.original}</p>
                  <p className="mt-1 font-medium text-ink">{p.improved}</p>
                  <p className="mt-1 text-xs text-muted">{p.why}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card p-6">
          <h2 className="flex items-center gap-2 font-semibold text-navy-900"><Eye size={16} aria-hidden /> On-camera observations</h2>
          {fb.visual_observations?.length ? (
            <ul className="mt-4 space-y-3 text-sm">
              {fb.visual_observations.map((v, i) => (
                <li key={i}>
                  <p className="font-medium text-ink">{v.aspect}</p>
                  <p className="text-muted">{v.observation}</p>
                  {v.suggestion && <p className="mt-0.5 text-ink">{v.suggestion}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Not assessed for this recording.</p>
          )}
          <p className="mt-4 text-xs text-muted">Based on {fb.frames_used ?? 0} still frames. Only observable factors such as framing, lighting and eye line are noted. We never infer emotions or personality.</p>
        </section>
      </div>

      {tasks.length > 0 && (
        <section className="card mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-navy-900">Practice exercises</h2>
            <Link href="/plan" className="text-sm font-semibold text-brand-600 hover:underline">Open practice plan</Link>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {tasks.map((t) => (
              <li key={String(t.id)} className="rounded-xl border border-line p-4 text-sm">
                <p className="font-medium text-ink">{String(t.task_title)}</p>
                <p className="mt-1 text-muted">{String(t.description)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {transcripts.length > 0 && (
        <details className="card mt-6 p-6">
          <summary className="cursor-pointer font-semibold text-navy-900">Transcript</summary>
          <div className="mt-4 space-y-4 text-sm">
            {transcripts.map((t, i) => (
              <div key={i}>
                {t.question ? <p className="font-medium text-ink">{String(t.question)}</p> : null}
                <p className="mt-1 whitespace-pre-line text-muted">{String(t.transcript_text)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">Automatic transcripts can contain mistakes.</p>
        </details>
      )}

      <p className="mt-6 text-xs text-muted">Model: {String(ev.model ?? "")} · Rubric {String(ev.rubric_version ?? "")}</p>
    </>
  );
}
