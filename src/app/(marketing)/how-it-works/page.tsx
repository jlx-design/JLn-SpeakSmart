import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-shell";
import { CoachCards, CtaBand, StepsSection } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "How it works" };

const PIPELINE = [
  ["Uploading recording", "Your recording is uploaded to private storage over an encrypted connection."],
  ["Transcribing speech", "Your audio is transcribed so feedback can quote exactly what you said."],
  ["Analysing performance", "Your transcript, timing and materials are assessed against the interview or presentation rubric."],
  ["Generating feedback", "We produce strengths, improvements, stronger example wording and exercises."],
  ["Preparing report", "Scores and feedback are saved to your report and progress history."],
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="How it works"
        title="Upload, record, review, improve"
        intro="Two coaching modes share one simple workflow. Here's what happens at each stage."
      />
      <section className="py-16">
        <div className="container-page">
          <CoachCards />
        </div>
      </section>
      <StepsSection />
      <section className="py-16 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Behind the scenes</p>
            <h2 className="mt-3 text-3xl font-bold text-navy-900">What happens after you submit</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              You&apos;ll see each stage as it happens. If a stage fails, you&apos;ll see a clear message and can retry without recording again.
            </p>
            <div className="mt-6 rounded-xl border border-line bg-surface p-5 text-sm leading-relaxed text-muted">
              <strong className="text-ink">About scores.</strong> Scores are coaching estimates based on explicit criteria. Categories we can&apos;t assess from the evidence available are marked &ldquo;not assessed&rdquo; rather than guessed.
            </div>
          </div>
          <ol className="space-y-3">
            {PIPELINE.map(([t, b], i) => (
              <li key={t} className="card flex gap-4 p-5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-navy-900">{t}</h3>
                  <p className="mt-1 text-sm text-muted">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
