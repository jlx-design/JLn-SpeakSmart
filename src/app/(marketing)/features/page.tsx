import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-shell";
import { CtaBand, ExampleReport, FeaturesGrid } from "@/components/marketing/sections";

export const metadata: Metadata = { title: "Features" };

const INTERVIEW = ["Relevance to the question", "Answer structure and STAR", "Clarity and communication", "Specificity and practical examples", "Alignment with the job description", "Professional language", "Conciseness and response timing"];
const PRESENTATION = ["Coverage of your outline", "Structure, transitions and conclusion", "Speaking pace and pauses", "Filler words and repetition", "Observable posture and camera engagement", "Time management against your slot"];

export default function FeaturesPage() {
  return (
    <>
      <PageHero eyebrow="Features" title="Everything you need to practise with purpose" intro="Built around your materials, your recordings and clear assessment criteria." />
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <FeaturesGrid />
        </div>
      </section>
      <section className="bg-surface py-16 sm:py-20">
        <div className="container-page grid gap-6 md:grid-cols-2">
          {[["Interview rubric", INTERVIEW], ["Presentation rubric", PRESENTATION]].map(([t, items]) => (
            <div key={t as string} className="card p-7">
              <h2 className="text-xl font-semibold text-navy-900">{t as string}</h2>
              <ul className="mt-4 grid gap-2 text-muted">
                {(items as string[]).map((i) => (
                  <li key={i} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <ExampleReport />
        </div>
      </section>
      <CtaBand />
    </>
  );
}
