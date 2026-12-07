import { apiUser, handle } from "@/lib/api";
import { logUsage, rateLimit } from "@/lib/dal";
import { sql } from "@/lib/db";
import { ApiError } from "@/lib/api";

/** Everything stored about the signed-in user, as JSON. Files are listed, not embedded. */
export const GET = handle(async () => {
  const { user, profile } = await apiUser();
  if (!(await rateLimit(`export:${user.id}`, 5, 3600))) throw new ApiError(429, "Please wait before exporting again.");
  const [sessions, documents, questions, recordings, transcripts, evaluations, tasks, coach] = await Promise.all([
    sql`select id, session_type, title, configuration, workspace, status, created_at from preparation_sessions where user_id = ${user.id} order by created_at`,
    sql`select id, session_id, file_name, file_type, file_size, category, extraction_status, extracted_text, created_at from documents where user_id = ${user.id}`,
    sql`select id, session_id, position, question, rationale, is_follow_up, source, selected from session_questions where user_id = ${user.id}`,
    sql`select id, session_id, question_id, mime_type, size_bytes, duration, status, source, created_at from recordings where user_id = ${user.id}`,
    sql`select recording_id, transcript_text, language, metrics, created_at from transcripts where user_id = ${user.id}`,
    sql`select id, session_id, session_type, status, overall_score, category_scores, strengths, improvements, detailed_feedback, metrics, model, rubric_version, created_at from evaluations where user_id = ${user.id}`,
    sql`select task_title, description, category, completed, completed_at, created_at from practice_tasks where user_id = ${user.id}`,
    sql`select role, content, created_at from coach_messages where user_id = ${user.id} order by created_at`,
  ]);
  await logUsage(user.id, "data_exported");
  const data = {
    exported_at: new Date().toISOString(),
    note: "Recordings and uploaded files are listed here but not embedded. You can view and download them in the app.",
    account: { id: user.id, email: user.email, profile },
    sessions, documents, questions, recordings, transcripts, evaluations, practice_tasks: tasks, coach_messages: coach,
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="speaksmart-data-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
});
