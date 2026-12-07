import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Video, Sparkles } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { getSessionForUser } from "@/lib/queries";
import { aiConfigured } from "@/lib/ai/client";
import { signedDownloadUrl } from "@/lib/storage";
import { DIFFICULTY, EXPERIENCE_LEVELS, INTERVIEW_TYPES, PRESENTATION_STYLES, PRESENTATION_TYPES, labelFor } from "@/lib/options";
import { stripInvisible } from "@/lib/validation";
import { rubricFor } from "@/lib/rubrics";
import type { OutlineAnalysis } from "@/lib/ai/prompts";
import { formatClock } from "@/lib/client/media";
import { StatusBadge, TypeBadge } from "@/components/app/session-badges";
import { BandBadge } from "@/components/app/score";
import { Alert } from "@/components/ui/form";
import { ActionButton, DeleteSessionButton, DocumentsPanel, QuestionsPanel, type DocItem, type QuestionItem } from "./panels";

export const metadata: Metadata = { title: "Practice session" };

type Rec = { id: string; created_at: string; duration: string | null; status: string; source: string; storage_path: string; mime_type: string | null; question: string | null };
type Ev = { id: string; created_at: string; status: string; overall_score: number | null; category_scores: { key: string; score: number | null }[]; recording_id: string | null };

const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireOnboarded();
  const { id } = await params;
  const sp = await searchParams;
  const session = await getSessionForUser(user.id, id);
  if (!session) notFound();
  const c = session.configuration as Record<string, string | number>;
  const interview = session.session_type === "interview";
  const ai = aiConfigured();

  const [docs, questions, recs, evals] = await Promise.all([
    sql`select id, file_name, file_size, category, extraction_status, coalesce(length(extracted_text), 0) as chars from documents where session_id = ${id} and user_id = ${user.id} order by created_at`,
    interview
      ? sql`select q.id, q.question, q.rationale, q.selected, q.is_follow_up, q.source,
              exists (select 1 from recordings r where r.question_id = q.id and r.status <> 'uploading') as answered
            from session_questions q where q.session_id = ${id} and q.user_id = ${user.id} order by q.position`
      : Promise.resolve([]),
    sql`select r.id, r.created_at, r.duration, r.status, r.source, r.storage_path, r.mime_type, q.question
        from recordings r left join session_questions q on q.id = r.question_id
        where r.session_id = ${id} and r.user_id = ${user.id} and r.status <> 'uploading' order by r.created_at desc limit 30`,
    sql`select id, created_at, status, overall_score, category_scores, recording_id from evaluations where session_id = ${id} and user_id = ${user.id} order by created_at desc`,
  ]);
  const recordings = recs as unknown as Rec[];
  const reports = evals as unknown as Ev[];
  const playback = new Map<string, string>();
  if (!interview) {
    await Promise.all(
      recordings.slice(0, 6).map(async (r) => {
        try {
          playback.set(r.id, await signedDownloadUrl(user.id, "recordings", r.storage_path, 1800));
        } catch {
          // Storage may be unavailable; the list still renders.
        }
      }),
    );
  }

  const details: [string, string][] = interview
    ? [
        ["Job title", String(c.job_title ?? "")],
        ["Company", String(c.company || "Not specified")],
        ["Industry", String(c.industry ?? "")],
        ["Experience", labelFor(EXPERIENCE_LEVELS, c.experience_level)],
        ["Interview type", labelFor(INTERVIEW_TYPES, c.interview_type)],
        ["Duration", `${c.duration_minutes} minutes`],
        ["Difficulty", labelFor(DIFFICULTY, c.difficulty)],
      ]
    : [
        ["Topic", String(c.topic ?? "")],
        ["Audience", String(c.audience ?? "")],
        ["Type", labelFor(PRESENTATION_TYPES, c.presentation_type)],
        ["Style", labelFor(PRESENTATION_STYLES, c.style)],
        ["Target length", `${c.duration_minutes} minutes`],
        ["Purpose", String(c.purpose ?? "")],
      ];

  const outline = (session as unknown as { workspace?: { outline?: OutlineAnalysis & { created_at: string } } }).workspace?.outline;
  const completed = reports.filter((r) => r.status === "completed");
  const rubric = rubricFor(session.session_type);
  const compare = completed.slice(0, 4).reverse();
  const docItems = (docs as unknown as DocItem[]).map((d) => ({ ...d, chars: Number(d.chars) }));

  return (
    <>
      <Link href="/history" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> All sessions
      </Link>
      {sp.created && (
        <div className="mb-6">
          <Alert tone="success">Session created. Add your documents, then start practising.</Alert>
        </div>
      )}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={session.session_type} />
            <StatusBadge status={session.status} />
          </div>
          <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">{stripInvisible(session.title)}</h1>
          <p className="mt-1 text-sm text-muted">Created {fmt(session.created_at)}</p>
        </div>
        {!interview && (
          <Link href={`/sessions/${id}/record`} className="btn btn-primary">
            <Video size={16} aria-hidden /> {recordings.length ? "Record another take" : "Record presentation"}
          </Link>
        )}
      </div>

      {!ai && (
        <div className="mb-6">
          <Alert tone="info">AI feedback is awaiting configuration. You can upload documents and record now; reports can be generated once it&apos;s set up.</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-semibold text-navy-900">Session details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {details.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-words text-ink">{stripInvisible(v)}</dd>
                </div>
              ))}
            </dl>
            {!interview && c.objectives ? (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-sm text-muted">Objectives</p>
                <p className="mt-1.5 whitespace-pre-line break-words text-sm text-ink">{stripInvisible(String(c.objectives))}</p>
              </div>
            ) : null}
          </section>
          <DocumentsPanel sessionId={id} type={session.session_type} docs={docItems} />
        </div>

        <div className="space-y-6">
          {interview ? (
            <QuestionsPanel sessionId={id} questions={questions as unknown as QuestionItem[]} aiReady={ai} hasDocs={docItems.some((d) => d.extraction_status === "completed")} />
          ) : (
            <section className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-navy-900">Material review</h2>
                  <p className="mt-1 text-sm text-muted">Check your structure, timing and likely audience questions before you rehearse.</p>
                </div>
                <ActionButton
                  url={`/api/sessions/${id}/outline`}
                  label={outline ? "Review again" : "Review my material"}
                  busyLabel="Reviewing…"
                  icon="sparkles"
                  disabled={!ai}
                />
              </div>
              {outline ? (
                <div className="mt-5 space-y-5 text-sm">
                  <p className="text-ink">{outline.summary}</p>
                  <div>
                    <h3 className="font-semibold text-navy-900">Structure</h3>
                    <p className="mt-1 text-ink">{outline.structure_feedback}</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="font-semibold text-teal-700">Strengths</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{outline.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-amber-800">Gaps to address</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{outline.gaps.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-navy-900">Suggested outline</h3>
                    <ol className="mt-2 space-y-2">
                      {outline.suggested_outline.map((s, i) => (
                        <li key={i} className="rounded-xl border border-line p-3">
                          <p className="flex justify-between gap-2 font-medium text-ink">
                            <span>{i + 1}. {s.section}</span>
                            <span className="shrink-0 text-muted"><Clock size={13} className="mr-1 inline" aria-hidden />{s.minutes} min</span>
                          </p>
                          <ul className="mt-1 list-disc pl-5 text-muted">{s.points.map((p, j) => <li key={j}>{p}</li>)}</ul>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="font-semibold text-navy-900">Opening ideas</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{outline.opening_ideas.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-navy-900">Closing ideas</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5">{outline.closing_ideas.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-navy-900">Questions your audience may ask</h3>
                    <ul className="mt-1 list-disc space-y-1 pl-5">{outline.likely_audience_questions.map((s, i) => <li key={i}>{s}</li>)}</ul>
                  </div>
                  <p className="text-xs text-muted">AI suggestions based on your material. Reviewed {fmt(outline.created_at)}.</p>
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
                  {ai ? "Upload your outline or slides, then tap Review my material." : "Material review is awaiting AI configuration."}
                </p>
              )}
            </section>
          )}

          {interview && (questions as unknown as QuestionItem[]).some((q) => q.answered && q.selected) && (
            <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <h2 className="font-semibold text-navy-900">Ready for feedback?</h2>
                <p className="mt-1 text-sm text-muted">We&apos;ll analyse your latest answer to each selected question.</p>
              </div>
              <ActionButton
                url={`/api/sessions/${id}/reports`}
                body={{}}
                label="Get my interview report"
                busyLabel="Starting…"
                icon="sparkles"
                className="btn btn-primary"
                redirectTo={(d) => `/reports/${d.id}`}
                disabled={!ai}
              />
            </section>
          )}

          {!interview && (
            <section className="card p-6">
              <h2 className="font-semibold text-navy-900">Your takes</h2>
              {recordings.length ? (
                <ul className="mt-4 space-y-4">
                  {recordings.map((r, i) => {
                    const analysed = reports.find((e) => e.recording_id === r.id);
                    return (
                      <li key={r.id} className="rounded-xl border border-line p-3">
                        {playback.get(r.id) &&
                          (r.mime_type?.startsWith("audio/") ? (
                            <audio src={playback.get(r.id)} controls preload="none" className="w-full" />
                          ) : (
                            <video src={playback.get(r.id)} controls preload="metadata" playsInline className="aspect-video w-full rounded-lg bg-black" />
                          ))}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm text-ink">
                            Take {recordings.length - i} · {r.duration ? formatClock(Number(r.duration)) : "Unknown length"} · {r.source === "upload" ? "Uploaded" : "Studio"}
                            <span className="block text-xs text-muted">{fmt(r.created_at)}</span>
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {analysed ? (
                              <Link href={`/reports/${analysed.id}`} className="btn btn-secondary">View report <ArrowRight size={16} aria-hidden /></Link>
                            ) : (
                              <ActionButton url={`/api/sessions/${id}/reports`} body={{ recordingId: r.id }} label="Get feedback" busyLabel="Starting…" icon="sparkles" className="btn btn-primary" redirectTo={(d) => `/reports/${d.id}`} disabled={!ai} />
                            )}
                            <ActionButton url={`/api/recordings/${r.id}`} method="DELETE" label="Delete" confirmText="Tap to confirm" busyLabel="Deleting…" icon="trash" className="btn btn-ghost" />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-line p-4 text-sm text-muted">No recordings yet. Record in the studio or upload an existing video.</p>
              )}
            </section>
          )}

          <section className="card p-6">
            <h2 className="font-semibold text-navy-900">Reports</h2>
            {reports.length ? (
              <ul className="mt-4 divide-y divide-line">
                {reports.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{fmt(e.created_at)}</p>
                      <p className="text-xs text-muted">
                        {e.status === "completed" ? (e.overall_score != null ? `${e.overall_score}/100` : "Scored by category") : e.status === "failed" ? "Needs attention" : "Preparing…"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {e.status === "completed" && <BandBadge score={e.overall_score} />}
                      <Link href={`/reports/${e.id}`} className="text-sm font-semibold text-brand-600 hover:underline">Open</Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">
                <Sparkles size={14} className="mr-1 inline text-brand-500" aria-hidden />
                Your reports will appear here after you record.
              </p>
            )}
            {compare.length >= 2 && (
              <div className="mt-6 overflow-x-auto">
                <h3 className="text-sm font-semibold text-navy-900">Compare attempts</h3>
                <table className="mt-2 w-full min-w-[22rem] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Category</th>
                      {compare.map((e, i) => <th key={e.id} className="px-2 py-2 text-right font-medium">#{i + 1}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr className="font-semibold">
                      <td className="py-2 pr-3">Overall</td>
                      {compare.map((e) => <td key={e.id} className="px-2 py-2 text-right tabular-nums">{e.overall_score ?? "–"}</td>)}
                    </tr>
                    {rubric.map((r) => (
                      <tr key={r.key}>
                        <td className="py-2 pr-3 text-muted">{r.label}</td>
                        {compare.map((e) => {
                          const s = e.category_scores.find((x) => x.key === r.key)?.score;
                          return <td key={e.id} className="px-2 py-2 text-right tabular-nums">{s ?? "–"}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted">Oldest to newest. A dash means not assessed.</p>
              </div>
            )}
          </section>

          <div className="flex justify-end">
            <DeleteSessionButton sessionId={id} />
          </div>
        </div>
      </div>
    </>
  );
}
