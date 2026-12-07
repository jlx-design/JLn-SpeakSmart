import { Logo } from "@/components/brand/logo";
import { TAGLINE } from "@/lib/config";
import { CheckCircle2 } from "lucide-react";

const POINTS = [
  "Practise interviews built from your own CV and job description",
  "Rehearse presentations against your outline",
  "Get specific, evidence-based feedback on every attempt",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-brand-500/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-24 h-[28rem] w-[28rem] rounded-full bg-teal-400/20 blur-3xl" />
        <Logo dark className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight">Speak with confidence. Perform at your best.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3 text-white/80">
                <CheckCircle2 className="mt-0.5 shrink-0 text-teal-300" size={20} aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm font-semibold tracking-wide text-teal-300">{TAGLINE}</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
