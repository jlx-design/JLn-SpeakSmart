import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { aiConfigured } from "@/lib/ai/client";
import { PageHeader } from "@/components/app/page-header";
import { Alert } from "@/components/ui/form";
import { CoachChat } from "./chat";

export const metadata: Metadata = { title: "AI coach" };

export default async function CoachPage({ searchParams }: { searchParams: Promise<{ report?: string }> }) {
  const { user } = await requireOnboarded();
  const { report } = await searchParams;
  const reportId = report && /^[0-9a-f-]{36}$/i.test(report) ? report : null;
  const [messages, reportRow] = await Promise.all([
    sql`select role, content from (select role, content, created_at from coach_messages where user_id = ${user.id} order by created_at desc limit 40) m order by created_at asc`,
    reportId ? sql`select s.title from evaluations e join preparation_sessions s on s.id = e.session_id where e.id = ${reportId} and e.user_id = ${user.id}` : Promise.resolve([]),
  ]);
  const ready = aiConfigured();
  return (
    <>
      <PageHeader title="AI coach" intro="Personal tips and exercises based on your own practice reports. Only you can see this conversation." />
      {!ready && <div className="mb-6"><Alert tone="info">The AI coach is awaiting configuration.</Alert></div>}
      {reportRow[0] && <p className="mb-4 text-sm text-muted">Talking about your report for <strong className="text-ink">{String(reportRow[0].title)}</strong>.</p>}
      <CoachChat initial={messages as { role: "user" | "assistant"; content: string }[]} reportId={reportRow[0] ? reportId : null} ready={ready} />
      <p className="mt-3 text-xs text-muted">The coach is an AI and can make mistakes. It never invents experience for you.</p>
    </>
  );
}
