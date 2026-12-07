"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import clsx from "clsx";
import { Logo } from "@/components/brand/logo";

const NAV = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={clsx("relative z-30", dark ? "text-white" : "border-b border-line bg-white/80 backdrop-blur")}>
      <div className="container-page flex h-16 items-center justify-between">
        <Logo dark={dark} />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx(
                "rounded-lg px-3 py-2 text-sm font-medium transition",
                dark ? "text-white/75 hover:text-white" : "text-muted hover:text-ink",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={dark ? "btn text-white/85 hover:text-white" : "btn-ghost"}>
            Log in
          </Link>
          <Link href="/signup" className="btn-primary">
            Start Practising
          </Link>
        </div>
        <button
          type="button"
          className={clsx("rounded-lg p-2 md:hidden", dark ? "text-white" : "text-ink")}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-16 border-b border-line bg-white p-5 text-ink shadow-lg md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2.5 font-medium hover:bg-surface" onClick={() => setOpen(false)}>
                {n.label}
              </Link>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/login" className="btn-secondary">Log in</Link>
              <Link href="/signup" className="btn-primary">Start Practising</Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
