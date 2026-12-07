import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { getSessionForUser } from "@/lib/queries";
import { aiConfigured } from "@/lib/ai/client";
import { getPlan, getSettings } from "@/lib/settings";
import { Studio, type StudioQuestion } from "./studio";

export const metadata: Metadata = { title: "Recording studio" };

export default async function RecordPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const { user, profile } = await requireOnboarded();
  const { id } = await params;
  const { q } = await searchParams;
  const session = await getSessionForUser(user.id, id);
  if (!session) notFound();
  const interview = session.session_type === "interview";

  const [plan, settings] = await Promise.all([getPlan(profile.plan_id), getSettings()]);
  const questions = interview
    ? ((await sql`
        select q.id, q.question, q.rationale, q.is_follow_up,
               exists (select 1 from recordings r where r.question_id = q.id and r.status <> 'uploading') as answered
        from session_questions q where q.session_id = ${id} and q.user_id = ${user.id} and q.selected
        order by q.position`) as unknown as StudioQuestion[])
    : [];

  return (
    <>
      <Link href={`/sessions/${id}`} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> {session.title}
      </Link>
      <h1 className="mb-6 text-2xl font-bold text-navy-900 sm:text-3xl">{interview ? "Mock interview" : "Rehearse your presentation"}</h1>
      {interview && !questions.length ? (
        <div className="card p-6">
          <p className="text-ink">Choose your interview questions first.</p>
          <Link href={`/sessions/${id}#questions`} className="btn btn-primary mt-4">Set up questions</Link>
        </div>
      ) : (
        <Studio
          sessionId={id}
          sessionType={session.session_type}
          questions={questions}
          startQuestionId={q ?? null}
          maxMinutes={plan.max_recording_minutes}
          maxMb={settings.uploads.max_recording_mb}
          aiReady={aiConfigured()}
          targetMinutes={Number((session.configuration as Record<string, unknown>).duration_minutes ?? 0)}
        />
      )}
    </>
  );
}
