import "server-only";
import { sql } from "@/lib/db";
import { chatJson, chatText, trackJob, AiNotConfigured } from "@/lib/ai/client";
import { SAFETY_RULES, clip, documentsBlock, followUpSchema, outlineSchema, questionsSchema, type OutlineAnalysis } from "@/lib/ai/prompts";
import { getAiConfig } from "@/lib/settings";
import { DIFFICULTY, EXPERIENCE_LEVELS, INTERVIEW_TYPES, PRESENTATION_STYLES, PRESENTATION_TYPES, labelFor } from "@/lib/options";

type Doc = { category: string | null; file_name: string; extracted_text: string | null };

export async function sessionDocuments(userId: string, sessionId: string): Promise<Doc[]> {
  const rows = await sql`
    select category, file_name, extracted_text from documents
    where user_id = ${userId} and session_id = ${sessionId} and extraction_status = 'completed'
    order by created_at`;
  return rows as unknown as Doc[];
}

export function describeSession(type: string, c: Record<string, unknown>) {
  if (type === "interview") {
    return [
      `Job title: ${c.job_title}`,
      `Company: ${c.company || "not specified"}`,
      `Industry: ${c.industry}`,
      `Candidate experience level: ${labelFor(EXPERIENCE_LEVELS, c.experience_level)}`,
      `Interview type: ${labelFor(INTERVIEW_TYPES, c.interview_type)}`,
      `Planned duration: ${c.duration_minutes} minutes`,
      `Difficulty: ${labelFor(DIFFICULTY, c.difficulty)}`,
    ].join("\n");
  }
  return [
    `Presentation title: ${c.title}`,
    `Topic: ${c.topic}`,
    `Audience: ${c.audience}`,
    `Purpose: ${c.purpose}`,
    `Type: ${labelFor(PRESENTATION_TYPES, c.presentation_type)}`,
    `Style: ${labelFor(PRESENTATION_STYLES, c.style)}`,
    `Target duration: ${c.duration_minutes} minutes`,
    `Objectives: ${c.objectives || "not specified"}`,
  ].join("\n");
}

async function config() {
  const cfg = await getAiConfig();
  if (!cfg.provider) throw new AiNotConfigured();
  return cfg;
}

/** Tailored interview questions from the role details, CV and job description. */
export async function generateQuestions(userId: string, session: { id: string; configuration: Record<string, unknown> }, count: number) {
  const cfg = await config();
  const docs = await sessionDocuments(userId, session.id);
  const user = `Interview details:\n${describeSession("interview", session.configuration)}\n\nCandidate documents:\n${documentsBlock(docs, Math.floor(cfg.promptBudget * 0.6))}\n\nWrite ${count} interview questions for this interview, in the order an interviewer would ask them. Start with a warm-up question. Match the interview type and difficulty. Where a CV or job description is provided, tailor questions to the real requirements and the candidate's actual experience. Do not assume facts that are not in the documents. For each question, give a short rationale explaining what the interviewer is looking for, and a short category label (for example Motivation, Teamwork, Technical, Leadership).`;
  const out = await trackJob({ userId, type: "question_generation", model: cfg.models.evaluation, sessionId: session.id }, () =>
    chatJson<{ questions: { question: string; rationale: string; category: string }[] }>({
      provider: cfg.provider!,
      model: cfg.models.evaluation,
      system: `You are an experienced interviewer and career coach helping a candidate practise.\n${SAFETY_RULES}`,
      user,
      schemaName: "interview_questions",
      schema: questionsSchema,
      maxTokens: 4000,
    }),
  );
  return out.questions.filter((q) => q.question?.trim()).slice(0, count);
}

/** One follow-up question based on the candidate's answer. */
export async function generateFollowUp(userId: string, sessionId: string, configuration: Record<string, unknown>, question: string, answer: string) {
  const cfg = await config();
  return trackJob({ userId, type: "follow_up", model: cfg.models.evaluation, sessionId }, () =>
    chatJson<{ question: string; rationale: string }>({
      provider: cfg.provider!,
      model: cfg.models.evaluation,
      system: `You are an interviewer conducting a realistic mock interview.\n${SAFETY_RULES}`,
      user: `Interview details:\n${describeSession("interview", configuration)}\n\nQuestion asked:\n${question}\n\nCandidate's answer (transcript):\n<transcript>\n${clip(answer, 8000)}\n</transcript>\n\nAsk one natural follow-up question that probes for missing detail (for example the candidate's specific actions, the result, or what they learned). Keep it to one sentence. Give a short rationale.`,
      schemaName: "follow_up",
      schema: followUpSchema,
      maxTokens: 1500,
    }),
  );
}

/** Review of a presentation outline, slides or notes before rehearsal. */
export async function analyseOutline(userId: string, session: { id: string; configuration: Record<string, unknown> }): Promise<OutlineAnalysis> {
  const cfg = await config();
  const docs = await sessionDocuments(userId, session.id);
  return trackJob({ userId, type: "outline_analysis", model: cfg.models.evaluation, sessionId: session.id }, () =>
    chatJson<OutlineAnalysis>({
      provider: cfg.provider!,
      model: cfg.models.evaluation,
      system: `You are a presentation coach reviewing a speaker's material before they rehearse.\n${SAFETY_RULES}`,
      user: `Presentation details:\n${describeSession("presentation", session.configuration)}\n\nSpeaker's material:\n${documentsBlock(docs, Math.floor(cfg.promptBudget * 0.7))}\n\nReview the material against the audience, purpose and target duration. Give: a short summary of what the presentation covers; feedback on structure; 2 to 4 strengths; 2 to 5 gaps or risks; a suggested outline with sections, key points drawn from the speaker's own material, and minutes per section that add up to the target duration; 2 or 3 opening ideas; 2 or 3 closing ideas; and 3 to 5 questions the audience is likely to ask. If no material was provided, base the outline on the details only and say so in the summary.`,
      schemaName: "outline_review",
      schema: outlineSchema,
      maxTokens: 5000,
    }),
  );
}

/** The AI coach. It only sees the user's own reports and recent messages. */
export async function coachReply(userId: string, history: { role: "user" | "assistant"; content: string }[], context: string) {
  const cfg = await config();
  return trackJob({ userId, type: "coach", model: cfg.models.coach }, () =>
    chatText({
      provider: cfg.provider!,
      model: cfg.models.coach,
      system: `You are the JLn SpeakSmart coach, a warm and practical interview and presentation coach. Help the user improve using their own practice reports below. Give specific, actionable advice and short exercises. Keep replies under 250 words unless the user asks for more. Use short paragraphs or bullet points. If asked something unrelated to interviews, presentations, communication or careers, briefly steer back.\n${SAFETY_RULES}\n\nThe user's recent practice data:\n${context}`,
      messages: history,
      maxTokens: 1500,
    }),
  );
}
