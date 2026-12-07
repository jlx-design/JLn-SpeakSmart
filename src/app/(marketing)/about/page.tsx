import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-shell";
import { CtaBand } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "About" };

const VALUES = [
  ["Honest", "Feedback is specific and evidence-based. We tell you what we can assess and what we can't."],
  ["Fair", "We never penalise accents, and we avoid assumptions based on appearance, gender, ethnicity or disability."],
  ["Private", "Your recordings and documents are yours. They're stored privately and never used for training without separate consent."],
  ["Encouraging", "Practice should build confidence. Every report highlights what went well alongside what to improve."],
] as const;

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About JLn SpeakSmart"
        title="A personal coach for the moments that matter"
        intro="JLn SpeakSmart helps people prepare for interviews and presentations through realistic practice, honest AI feedback and steady improvement."
      />
      <section className="py-16 sm:py-20">
        <div className="container-page grid gap-12 lg:grid-cols-2">
          <div className="space-y-5 text-lg leading-relaxed text-muted">
            <p>
              Most people prepare for high-stakes speaking by reading notes and hoping for the best. Rehearsing out loud works far better, but useful feedback is hard to come by when there&apos;s no coach in the room.
            </p>
            <p>
              JLn SpeakSmart closes that gap. Upload the materials you&apos;re preparing with, record yourself, and get feedback that refers to what you actually said and what you set out to say.
            </p>
            <p>
              It&apos;s built for everyone who needs to speak well: students and graduates, job seekers, employees and managers, executives and entrepreneurs, teachers and professional speakers.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {VALUES.map(([t, b]) => (
              <div key={t} className="card p-6">
                <h2 className="text-lg font-semibold text-navy-900">{t}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
