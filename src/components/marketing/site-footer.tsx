import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { TAGLINE } from "@/lib/config";

const COLS = [
  { title: "Product", links: [["/features", "Features"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]] },
  { title: "Company", links: [["/about", "About"], ["/#faq", "FAQ"]] },
  { title: "Legal", links: [["/privacy", "Privacy policy"], ["/terms", "Terms and conditions"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="bg-navy-950 text-white/70">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Your personal AI coach for interviews and presentations.
          </p>
          <p className="mt-3 text-sm font-semibold text-teal-300">{TAGLINE}</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold text-white">{c.title}</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} JLn SpeakSmart. All rights reserved.</p>
          <p>AI scores are coaching estimates, not objective measures of employability or presentation success.</p>
        </div>
      </div>
    </footer>
  );
}
