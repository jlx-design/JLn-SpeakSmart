import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import {
  CoachCards,
  CtaBand,
  ExampleReport,
  FaqList,
  FeaturesGrid,
  PricingCards,
  SampleTestimonials,
  SectionHeading,
  StepsSection,
  StudioDemo,
} from "@/components/marketing/sections";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative overflow-hidden bg-navy-900">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_0%,rgba(31,102,255,0.45),transparent),radial-gradient(40%_40%_at_0%_100%,rgba(47,224,195,0.18),transparent)]" />
        <SiteHeader dark />
        <section className="relative">
          <div className="container-page pb-20 pt-14 text-center sm:pb-28 sm:pt-20">
            <p className="fade-up mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">
              Prepare. Practise. Perform.
            </p>
            <h1 className="fade-up mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-[1.08] text-white sm:text-6xl">
              Speak with Confidence. <span className="text-gradient">Perform at Your Best.</span>
            </h1>
            <p className="fade-up mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/75">
              Prepare for your next interview or presentation with your personal AI coach. Practise on video, receive intelligent feedback and improve every time you speak.
            </p>
            <div className="fade-up mt-9 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="btn-primary px-6 py-3 text-base">
                Start Practising <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/how-it-works" className="btn-on-dark px-6 py-3 text-base">Explore How It Works</Link>
            </div>
            <p className="mt-5 flex items-center justify-center gap-1.5 text-sm text-white/55">
              <ShieldCheck size={16} aria-hidden /> Free to start. Your recordings stay private.
            </p>
            <div className="mt-16 text-left">
              <CoachCards dark />
            </div>
          </div>
        </section>
        <section className="relative pb-24">
        <div className="container-page">
          <div className="mb-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">Product demonstration</p>
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">A recording studio built for practice</h2>
            <p className="mx-auto mt-4 max-w-2xl text-white/70">
              Answer one question at a time or rehearse your full presentation, then review, retake and submit for feedback.
            </p>
          </div>
          <StudioDemo />
        </div>
      </section>
      </div>

      <main className="flex-1">
        <StepsSection />

        <section className="py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading
              eyebrow="Features"
              title="Honest, specific feedback you can act on"
              intro="Every piece of feedback is tied to evidence from your recording and your materials."
            />
            <div className="mt-14">
              <FeaturesGrid />
            </div>
          </div>
        </section>

        <section className="bg-surface py-20 sm:py-24">
          <div className="container-page grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHeading
              center={false}
              eyebrow="Performance reports"
              title="See exactly what to improve, and why"
              intro="Reports show category scores against clear criteria, quote your own words as evidence, and suggest stronger wording without inventing experience you don't have."
            />
            <ExampleReport />
          </div>
        </section>

        <section className="py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading eyebrow="What people could say" title="Designed around how people really practise" />
            <div className="mt-10">
              <SampleTestimonials />
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 bg-surface py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading eyebrow="Pricing" title="Start free. Upgrade when it's available." />
            <div className="mt-14">
              <PricingCards />
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading eyebrow="FAQ" title="Questions, answered" />
            <div className="mt-12">
              <FaqList />
            </div>
          </div>
        </section>

        <CtaBand />
      </main>
      <SiteFooter />
    </div>
  );
}
