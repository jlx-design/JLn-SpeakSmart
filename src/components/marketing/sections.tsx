import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, ChevronDown, Mic, Presentation, Quote } from "lucide-react";
import { FAQ, FEATURES, PLANS, STEPS } from "./content";
import { FeatureIcon } from "./icon";

export function SectionHeading({ eyebrow, title, intro, center = true }: { eyebrow: string; title: string; intro?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold text-navy-900 sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>}
    </div>
  );
}

export function CoachCards({ dark = false }: { dark?: boolean }) {
  const cards = [
    {
      icon: Briefcase,
      title: "Interview Coach",
      line: "Turn interview anxiety into interview confidence.",
      points: ["Questions generated from your CV and the job description", "One-question-at-a-time mock interviews with follow-ups", "STAR analysis and stronger example answers"],
    },
    {
      icon: Presentation,
      title: "Presentation Coach",
      line: "Deliver presentations that communicate, engage and inspire.",
      points: ["Outline analysis so feedback checks what you meant to cover", "Delivery feedback on pace, pauses and filler words", "Improved openings, conclusions and timing advice"],
    },
  ];
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {cards.map((c) => (
        <div
          key={c.title}
          className={
            dark
              ? "group rounded-[var(--radius-card)] border border-white/10 bg-white/[0.06] p-7 backdrop-blur transition hover:border-teal-300/40 hover:bg-white/[0.09]"
              : "card group p-7 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
          }
        >
          <div className={dark ? "flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-teal-400 text-white" : "flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"}>
            <c.icon size={24} aria-hidden />
          </div>
          <h3 className={dark ? "mt-5 text-sm font-semibold uppercase tracking-[0.14em] text-teal-300" : "mt-5 text-sm font-semibold uppercase tracking-[0.14em] text-brand-600"}>{c.title}</h3>
          <p className={dark ? "mt-2 text-xl font-semibold text-white" : "mt-2 text-xl font-semibold text-navy-900"}>{c.line}</p>
          <ul className="mt-5 space-y-2.5">
            {c.points.map((p) => (
              <li key={p} className={dark ? "flex gap-2.5 text-sm text-white/75" : "flex gap-2.5 text-sm text-muted"}>
                <CheckCircle2 size={18} className={dark ? "mt-px shrink-0 text-teal-300" : "mt-px shrink-0 text-teal-500"} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function StepsSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-surface py-20 sm:py-24">
      <div className="container-page">
        <SectionHeading eyebrow="How it works" title="From preparation to performance in five steps" />
        <ol className="mt-14 grid gap-5 md:grid-cols-5">
          {STEPS.map((s) => (
            <li key={s.n} className="card relative p-6">
              <span className="font-display text-sm font-bold text-brand-500">{s.n}</span>
              <h3 className="mt-3 font-semibold text-navy-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function FeaturesGrid() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {FEATURES.map((f) => (
        <div key={f.title} className="card p-6">
          <div className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <FeatureIcon name={f.icon} size={20} />
          </div>
          <h3 className="mt-4 font-semibold text-navy-900">{f.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
        </div>
      ))}
    </div>
  );
}

/** Product illustration of the recording studio. Not live data. */
export function StudioDemo() {
  return (
    <div className="relative mx-auto max-w-4xl" aria-label="Illustration of the JLn SpeakSmart recording studio">
      <div className="rounded-[1.75rem] border border-white/10 bg-navy-950/80 p-3 shadow-2xl shadow-brand-900/40 backdrop-blur">
        <div className="flex items-center gap-1.5 px-2 pb-3" aria-hidden>
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
        </div>
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950">
            <div aria-hidden className="absolute inset-0 flex items-center justify-center">
              <div className="flex size-24 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10">
                <Mic size={36} className="text-white/40" />
              </div>
            </div>
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-white">
              <span className="size-2 animate-pulse rounded-full bg-red-500" aria-hidden /> REC 01:42
            </div>
            <div className="absolute inset-x-4 bottom-4 flex items-end gap-1" aria-hidden>
              {[40, 65, 30, 80, 55, 70, 35, 90, 60, 45, 75, 50, 85, 40, 60, 30, 70, 55, 65, 45].map((h, i) => (
                <span key={i} className="w-full rounded-full bg-gradient-to-t from-brand-500 to-teal-300 opacity-80" style={{ height: `${h * 0.4}px` }} />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-2xl bg-white/[0.04] p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-300">Question 3 of 8</p>
            <p className="text-sm font-medium leading-relaxed text-white">
              Tell me about a time you had to deliver a project under a tight deadline. What did you do?
            </p>
            <div className="mt-auto rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-white/60">
              Tip: structure your answer with Situation, Task, Action and Result.
            </div>
            <div className="flex gap-2">
              <span className="flex-1 rounded-lg bg-white/10 py-2 text-center text-xs font-semibold text-white">Pause</span>
              <span className="flex-1 rounded-lg bg-brand-500 py-2 text-center text-xs font-semibold text-white">Finish answer</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Clearly labelled example of the report format. Illustrative values only. */
export function ExampleReport() {
  const cats = [
    ["Answer relevance", 84],
    ["Structure (STAR)", 66],
    ["Clarity", 78],
    ["Use of examples", 58],
    ["Alignment with the role", 72],
    ["Conciseness", 61],
  ] as const;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Example report · illustrative values</p>
          <p className="mt-1 font-semibold text-navy-900">Behavioural interview · Project Coordinator</p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">Sample, not a real user</span>
      </div>
      <div className="grid gap-8 p-6 md:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center justify-center">
          <div className="relative size-36">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-line)" strokeWidth="10" />
              <circle cx="60" cy="60" r="52" fill="none" stroke="url(#g)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${0.7 * 326.7} 326.7`} />
              <defs>
                <linearGradient id="g" x1="0" x2="1">
                  <stop offset="0" stopColor="var(--color-brand-500)" />
                  <stop offset="1" stopColor="var(--color-teal-400)" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-4xl font-bold text-navy-900">70</span>
              <span className="text-xs text-muted">overall</span>
            </div>
          </div>
          <p className="mt-3 max-w-[12rem] text-center text-xs text-muted">A coaching estimate, not a measure of employability.</p>
        </div>
        <div className="space-y-6">
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {cats.map(([c, v]) => (
              <li key={c}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-ink">{c}</span>
                  <span className="font-semibold text-navy-900">{v}</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-surface" role="presentation">
                  <div className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-teal-400" style={{ width: `${v}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-teal-50 p-4">
              <p className="text-sm font-semibold text-teal-700">What went well</p>
              <p className="mt-1.5 text-sm text-ink/80">Clear description of the situation and your responsibility for the deadline.</p>
            </div>
            <div className="rounded-xl bg-brand-50 p-4">
              <p className="text-sm font-semibold text-brand-700">What to improve</p>
              <p className="mt-1.5 text-sm text-ink/80">
                The result is missing. You said <em>&ldquo;and it went fine in the end&rdquo;</em>. Say what was delivered, when, and what changed because of it.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SampleTestimonials() {
  const items = [
    { quote: "Seeing my own transcript next to the STAR breakdown showed me exactly where my answers lost focus.", who: "Sample graduate job seeker" },
    { quote: "The missing-sections check caught two points from my outline that I kept skipping when I rehearsed.", who: "Sample conference speaker" },
    { quote: "Short, specific exercises after each attempt made practice feel purposeful rather than repetitive.", who: "Sample team manager" },
  ];
  return (
    <div>
      <p className="mx-auto mb-8 max-w-xl rounded-full bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800 ring-1 ring-amber-200">
        Sample content for layout only. These are not real customer testimonials and will be replaced with genuine feedback.
      </p>
      <div className="grid gap-5 md:grid-cols-3">
        {items.map((t) => (
          <figure key={t.who} className="card p-6">
            <Quote size={22} className="text-brand-300" aria-hidden />
            <blockquote className="mt-3 text-ink/85">{t.quote}</blockquote>
            <figcaption className="mt-4 text-sm font-medium text-muted">{t.who}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export function PricingCards() {
  return (
    <div>
      <div className="grid gap-5 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.id} className={p.available ? "card relative p-7 ring-2 ring-brand-500" : "card relative p-7"}>
            {p.available && (
              <span className="absolute -top-3 left-7 rounded-full bg-brand-500 px-3 py-1 text-xs font-semibold text-white">Available now</span>
            )}
            <h3 className="text-lg font-semibold text-navy-900">{p.name}</h3>
            <p className="mt-1 text-sm text-muted">{p.blurb}</p>
            <p className="mt-5 font-display text-3xl font-bold text-navy-900">
              {p.price}
              {p.available && <span className="text-base font-medium text-muted"> / month</span>}
            </p>
            <ul className="mt-6 space-y-2.5">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-sm text-ink/80">
                  <CheckCircle2 size={18} className="mt-px shrink-0 text-teal-500" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            {p.available ? (
              <Link href="/signup" className="btn-primary mt-7 w-full">Start practising free</Link>
            ) : (
              <span className="btn-secondary mt-7 w-full cursor-default opacity-70" aria-disabled>Not yet available</span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Paid plans are not on sale yet. Every account currently starts on Free, and we&apos;ll announce pricing before any paid plan launches.
      </p>
    </div>
  );
}

export function FaqList() {
  return (
    <div className="mx-auto max-w-3xl divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white">
      {FAQ.map((f) => (
        <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-navy-900">
            {f.q}
            <ChevronDown size={20} className="shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaBand() {
  return (
    <section className="py-20">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-navy-900 px-8 py-14 text-center sm:px-14">
          <div aria-hidden className="absolute -right-20 -top-24 size-80 rounded-full bg-brand-500/30 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 -left-20 size-80 rounded-full bg-teal-400/20 blur-3xl" />
          <h2 className="relative text-3xl font-bold text-white sm:text-4xl">Your next performance starts with practice.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/70">Create a free account and run your first practice session in minutes.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-primary px-6 py-3 text-base">
              Start Practising <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/how-it-works" className="btn-on-dark px-6 py-3 text-base">Explore How It Works</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
