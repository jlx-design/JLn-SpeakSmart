"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireOnboarded, logUsage } from "@/lib/dal";
import { deleteObjects } from "@/lib/storage";
import { cleanText } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function toggleQuestion(sessionId: string, questionId: string, selected: boolean) {
  const { user } = await requireOnboarded();
  if (!UUID.test(questionId)) return;
  await sql`update session_questions set selected = ${selected} where id = ${questionId} and user_id = ${user.id}`;
  revalidatePath(`/sessions/${sessionId}`);
}

export async function deleteQuestion(sessionId: string, questionId: string) {
  const { user } = await requireOnboarded();
  if (!UUID.test(questionId)) return;
  await sql`delete from session_questions where id = ${questionId} and user_id = ${user.id}`;
  revalidatePath(`/sessions/${sessionId}`);
}

export async function addQuestion(sessionId: string, text: string): Promise<{ error?: string }> {
  const { user } = await requireOnboarded();
  const question = cleanText(text, 600);
  if (question.length < 8) return { error: "Write a full question (at least 8 characters)." };
  if (!UUID.test(sessionId)) return { error: "Invalid session." };
  const s = await sql`select id from preparation_sessions where id = ${sessionId} and user_id = ${user.id} and session_type = 'interview'`;
  if (!s.length) return { error: "Session not found." };
  const n = await sql`select count(*)::int as n, coalesce(max(position), 0) as p from session_questions where session_id = ${sessionId}`;
  if (Number(n[0].n) >= 30) return { error: "A session can hold up to 30 questions." };
  await sql`insert into session_questions (user_id, session_id, position, question, source) values (${user.id}, ${sessionId}, ${Number(n[0].p) + 1}, ${question}, 'user')`;
  await sql`update preparation_sessions set status = 'ready' where id = ${sessionId} and status = 'draft'`;
  revalidatePath(`/sessions/${sessionId}`);
  return {};
}

/** Deletes a session with its documents, recordings, transcripts and reports. */
export async function deleteSession(sessionId: string) {
  const { user } = await requireOnboarded();
  if (!UUID.test(sessionId)) return;
  const docs = await sql`select storage_path from documents where session_id = ${sessionId} and user_id = ${user.id}`;
  const recs = await sql`select storage_path, audio_paths, frame_paths from recordings where session_id = ${sessionId} and user_id = ${user.id}`;
  const deleted = await sql`delete from preparation_sessions where id = ${sessionId} and user_id = ${user.id} returning id`;
  if (!deleted.length) return;
  await deleteObjects(user.id, "documents", docs.map((d) => String(d.storage_path))).catch(() => {});
  const keys = recs.flatMap((r) => [String(r.storage_path), ...((r.audio_paths as { key: string }[]) ?? []).map((p) => p.key), ...((r.frame_paths as string[]) ?? [])]);
  await deleteObjects(user.id, "recordings", keys).catch(() => {});
  await logUsage(user.id, "session_deleted");
  revalidatePath("/dashboard");
  redirect("/history?deleted=1");
}
