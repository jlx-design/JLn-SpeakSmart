import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, Presentation } from "lucide-react";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Choose your coach" };

const MODES = [
  {
    href: "/practice/interview/new",
    icon: Briefcase,
    name: "Interview Coach",
    line: "Turn interview anxiety into interview confidence.",
    you: ["Your CV or resume", "The job description", "Any cover letter or notes"],
    get: ["Questions tailored to the role and your experience", "A mock interview, one question at a time", "STAR analysis and stronger example answers"],
    tone: "brand",
  },
  {
    href: "/practice/presentation/new",
    icon: Presentation,
    name: "Presentation Coach",
    line: "Deliver presentations that communicate, engage and inspire.",
    you: ["Your outline or slides", "Speaking notes", "Audience, purpose and time slot"],
    get: ["A check against your intended structure", "Feedback on pace, pauses and filler words", "Improved opening, conclusion and exercises"],
    tone: "teal",
  },
] as const;

export default async function PracticePage() {
  await requireOnboarded();
  return (
    <>
      <PageHeader title="What are you preparing for?" intro="Choose a coach. You can switch any time, and your progress is tracked separately for each." />
      <div className="grid gap-6 lg:grid-cols-2">
        {MODES.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className="card group flex flex-col p-7 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[var(--shadow-lift)]"
          >
            <span className={m.tone === "brand" ? "flex size-14 items-center justify-center rounded-2xl bg-brand-500 text-white" : "flex size-14 items-center justify-center rounded-2xl bg-teal-500 text-white"}>
              <m.icon size={28} aria-hidden />
            </span>
            <h2 className="mt-6 text-2xl font-bold text-navy-900">{m.name}</h2>
            <p className="mt-2 text-muted">{m.line}</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">You&apos;ll add</p>
                <ul className="mt-2.5 space-y-2 text-sm">
                  {m.you.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">You&apos;ll get</p>
                <ul className="mt-2.5 space-y-2 text-sm">
                  {m.get.map((x) => (
                    <li key={x} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-teal-500" aria-hidden />{x}</li>
                  ))}
                </ul>
              </div>
            </div>
            <span className="mt-8 inline-flex items-center gap-2 font-semibold text-brand-600">
              Start {m.name.split(" ")[0].toLowerCase()} practice <ArrowRight size={18} className="transition group-hover:translate-x-1" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
