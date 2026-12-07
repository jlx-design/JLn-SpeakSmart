import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileUp, Video, BarChart3 } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { getSessionForUser } from "@/lib/queries";
import { DIFFICULTY, EXPERIENCE_LEVELS, INTERVIEW_TYPES, PRESENTATION_STYLES, PRESENTATION_TYPES, labelFor } from "@/lib/options";
import { StatusBadge, TypeBadge } from "@/components/app/session-badges";
import { Alert } from "@/components/ui/form";

export const metadata: Metadata = { title: "Practice session" };

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireOnboarded();
  const { id } = await params;
  const sp = await searchParams;
  const session = await getSessionForUser(user.id, id);
  if (!session) notFound();
  const c = session.configuration as Record<string, string | number>;
  const interview = session.session_type === "interview";

  const details: [string, string][] = interview
    ? [
        ["Job title", String(c.job_title ?? "")],
        ["Company", String(c.company || "Not specified")],
        ["Industry", String(c.industry ?? "")],
        ["Experience level", labelFor(EXPERIENCE_LEVELS, c.experience_level)],
        ["Interview type", labelFor(INTERVIEW_TYPES, c.interview_type)],
        ["Duration", `${c.duration_minutes} minutes`],
        ["Difficulty", labelFor(DIFFICULTY, c.difficulty)],
      ]
    : [
        ["Topic", String(c.topic ?? "")],
        ["Audience", String(c.audience ?? "")],
        ["Type", labelFor(PRESENTATION_TYPES, c.presentation_type)],
        ["Style", labelFor(PRESENTATION_STYLES, c.style)],
        ["Duration", `${c.duration_minutes} minutes`],
        ["Purpose", String(c.purpose ?? "")],
      ];

  const steps = [
    { icon: FileUp, title: interview ? "Upload your CV and job description" : "Upload your outline, slides or notes", body: "PDF, DOCX, TXT" + (interview ? "" : " and PPTX") + " up to 20 MB." },
    { icon: Video, title: interview ? "Answer tailored interview questions" : "Record your presentation", body: "Use your camera and microphone in the recording studio, or upload an existing video." },
    { icon: BarChart3, title: "Review your performance report", body: "Category scores, transcript evidence, stronger wording and exercises." },
  ];

  return (
    <>
      <Link href="/dashboard" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> Dashboard
      </Link>
      {sp.created && (
        <div className="mb-6">
          <Alert tone="success">Session created and saved.</Alert>
        </div>
      )}
      <div className="mb-8">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={session.session_type} />
          <StatusBadge status={session.status} />
        </div>
        <h1 className="mt-3 text-2xl font-bold text-navy-900 sm:text-3xl">{session.title}</h1>
        <p className="mt-1 text-sm text-muted">Created {new Date(session.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <section className="card p-6">
          <h2 className="font-semibold text-navy-900">Session details</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {details.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_1fr] gap-3">
                <dt className="text-muted">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          {!interview && c.objectives ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-sm text-muted">Objectives</p>
              <p className="mt-1.5 whitespace-pre-line text-sm text-ink">{String(c.objectives)}</p>
            </div>
          ) : null}
        </section>
        <section className="card p-6">
          <h2 className="font-semibold text-navy-900">Next steps</h2>
          <ol className="mt-4 space-y-3">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-xl border border-line p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <s.icon size={20} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{i + 1}. {s.title}</p>
                  <p className="mt-1 text-sm text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-900">
            Document upload and the recording studio are being built in the next phase. Your session is saved and will be ready for them.
          </p>
        </section>
      </div>
    </>
  );
}
