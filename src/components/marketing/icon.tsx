import { AudioLines, FileText, LineChart, ListChecks, MessageSquare, ShieldCheck, Target, Video, type LucideProps } from "lucide-react";

const MAP = { AudioLines, FileText, LineChart, ListChecks, MessageSquare, ShieldCheck, Target, Video };

export function FeatureIcon({ name, ...props }: { name: keyof typeof MAP } & LucideProps) {
  const Icon = MAP[name];
  return <Icon aria-hidden {...props} />;
}
