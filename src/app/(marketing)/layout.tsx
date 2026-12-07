import { PageShell } from "@/components/marketing/page-shell";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <PageShell>{children}</PageShell>;
}
