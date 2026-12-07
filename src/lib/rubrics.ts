/** Scoring rubrics. Shared by the AI pipeline and the report UI. */
export type RubricCategory = { key: string; label: string; guide: string; kind?: "visual" | "pace" | "timing" };

export const RUBRIC_VERSION = "2026-12-v1";

export const INTERVIEW_RUBRIC: RubricCategory[] = [
  { key: "relevance", label: "Relevance to the question", guide: "Does each answer address what was asked, directly and early?" },
  { key: "structure", label: "Answer structure", guide: "Logical order. For behavioural or competency questions, a clear Situation, Task, Action and Result (STAR)." },
  { key: "evidence", label: "Evidence and examples", guide: "Specific, concrete examples, the candidate's own actions, and measurable results where they were given." },
  { key: "role_fit", label: "Alignment with the role", guide: "Links answers to the skills and responsibilities of the role (using the job description when one was provided)." },
  { key: "clarity", label: "Clarity and conciseness", guide: "Easy to follow, no unnecessary repetition or rambling, appropriate length." },
  { key: "delivery", label: "Verbal delivery", guide: "Pace and filler words, based on the measured speech metrics.", kind: "pace" },
  { key: "presence", label: "On-camera presence", guide: "Observable only: framing, lighting, looking toward the camera, upright posture. Requires video frames.", kind: "visual" },
];

export const PRESENTATION_RUBRIC: RubricCategory[] = [
  { key: "opening", label: "Opening and hook", guide: "Does the opening capture attention and state the purpose?" },
  { key: "structure", label: "Structure and flow", guide: "Clear sections, signposting and transitions; a logical journey." },
  { key: "content", label: "Content clarity", guide: "Key messages are clear, accurate to the user's own material, and well explained." },
  { key: "audience", label: "Audience focus", guide: "Language, examples and depth suit the stated audience." },
  { key: "purpose", label: "Purpose and call to action", guide: "Delivers on the stated purpose and objectives; ends with a clear takeaway or call to action." },
  { key: "delivery", label: "Verbal delivery", guide: "Pace and filler words, based on the measured speech metrics.", kind: "pace" },
  { key: "timing", label: "Timing", guide: "Actual length compared with the target duration.", kind: "timing" },
  { key: "presence", label: "On-camera presence", guide: "Observable only: framing, lighting, looking toward the camera, posture and gestures visible in frame. Requires video frames.", kind: "visual" },
];

export function rubricFor(type: string) {
  return type === "interview" ? INTERVIEW_RUBRIC : PRESENTATION_RUBRIC;
}

export type CategoryResult = { key: string; label?: string; assessed: boolean; score: number | null; evidence: string; feedback: string };
export type AnswerFeedback = {
  question_index: number;
  question: string;
  star_applicable: boolean;
  star: { situation: boolean; task: boolean; action: boolean; result: boolean };
  feedback: string;
  stronger_answer: string;
};
export type ReportFeedback = {
  summary: string;
  strengths: { title: string; detail: string; evidence: string }[];
  improvements: { title: string; detail: string; suggestion: string }[];
  answers: AnswerFeedback[];
  better_phrasing: { original: string; improved: string; why: string }[];
  visual_observations: { aspect: string; observation: string; suggestion: string }[];
  next_focus: string;
  transcript_excerpt?: string;
};

export const REPORT_STAGES = [
  ["uploading", "Uploading"],
  ["transcribing", "Transcribing"],
  ["analysing", "Analysing"],
  ["generating_feedback", "Generating feedback"],
  ["preparing_report", "Preparing report"],
] as const;

export function scoreBand(score: number | null) {
  if (score == null) return { label: "Not assessed", tone: "muted" as const };
  if (score >= 85) return { label: "Excellent", tone: "teal" as const };
  if (score >= 70) return { label: "Strong", tone: "brand" as const };
  if (score >= 55) return { label: "Developing", tone: "amber" as const };
  return { label: "Needs focus", tone: "red" as const };
}
