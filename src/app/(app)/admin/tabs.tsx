"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const TABS = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/plans", "Plans"],
  ["/admin/ai", "AI monitoring"],
  ["/admin/settings", "Settings"],
  ["/admin/audit", "Audit log"],
] as const;

export function AdminTabs() {
  const path = usePathname();
  return (
    <nav className="-mx-4 mb-8 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" aria-label="Admin">
      {TABS.map(([href, label]) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={clsx("whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium", active ? "bg-navy-900 text-white" : "bg-white text-muted ring-1 ring-line hover:text-ink")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
