"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { LayoutDashboard, Mic, Settings, UserRound, Shield, Menu, X, LogOut, History, TrendingUp, ListChecks, MessageCircle } from "lucide-react";
import { Logo } from "@/components/brand/logo";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/practice", label: "Start practice", icon: Mic },
  { href: "/history", label: "History", icon: History },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/plan", label: "Practice plan", icon: ListChecks },
  { href: "/coach", label: "AI coach", icon: MessageCircle },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppNav({
  name,
  email,
  isAdmin,
  signOut,
}: {
  name: string;
  email: string;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = isAdmin ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;
  const initials = (name || email).split(/[\s@]/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");

  const links = (
    <nav className="flex flex-col gap-1" aria-label="App">
      {items.map((n) => {
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white",
            )}
          >
            <n.icon size={18} aria-hidden className={active ? "text-teal-300" : undefined} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );

  const account = (
    <div className="border-t border-white/10 pt-4">
      <div className="flex items-center gap-3 px-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-teal-400 text-sm font-semibold text-white" aria-hidden>
          {initials || "?"}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{name || "Your account"}</p>
          <p className="truncate text-xs text-white/55">{email}</p>
        </div>
      </div>
      <form action={signOut} className="mt-3">
        <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/65 hover:bg-white/5 hover:text-white">
          <LogOut size={18} aria-hidden /> Log out
        </button>
      </form>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between bg-navy-900 p-5 lg:flex">
        <div>
          <Logo dark href="/dashboard" className="mb-8 px-2" />
          {links}
        </div>
        {account}
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-navy-900 px-4 lg:hidden">
        <Logo dark href="/dashboard" />
        <button type="button" className="rounded-lg p-2 text-white" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-16 z-30 flex flex-col gap-4 bg-navy-900 p-4 pb-6 shadow-xl lg:hidden">
          {links}
          {account}
        </div>
      )}
    </>
  );
}
