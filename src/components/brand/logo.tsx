import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/logo-192.png"
      alt=""
      width={size}
      height={size}
      className={clsx("shrink-0", className)}
      priority
    />
  );
}

export function Logo({ dark = false, href = "/", className }: { dark?: boolean; href?: string; className?: string }) {
  return (
    <Link href={href} className={clsx("flex items-center gap-2.5", className)} aria-label="JLn SpeakSmart home">
      <LogoMark />
      <span className={clsx("font-display text-[17px] font-bold tracking-tight", dark ? "text-white" : "text-navy-900")}>
        JLn <span className={dark ? "text-teal-300" : "text-brand-500"}>SpeakSmart</span>
      </span>
    </Link>
  );
}
