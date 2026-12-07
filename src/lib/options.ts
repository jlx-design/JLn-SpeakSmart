export const EXPERIENCE_LEVELS = [
  ["student", "Student"],
  ["graduate", "Recent graduate"],
  ["early_career", "Early career (0–3 years)"],
  ["mid_career", "Mid career (3–10 years)"],
  ["senior", "Senior professional (10+ years)"],
  ["executive", "Executive or leader"],
] as const;

export const INTENDED_USES = [
  ["interview", "Interview preparation"],
  ["presentation", "Presentation preparation"],
  ["both", "Both"],
] as const;

export const LANGUAGES = [
  ["en", "English"],
  ["fr", "French"],
  ["es", "Spanish"],
  ["pt", "Portuguese"],
  ["de", "German"],
  ["ar", "Arabic"],
  ["zh", "Chinese"],
  ["sw", "Swahili"],
] as const;

export const INTERVIEW_TYPES = [
  ["general", "General interview"],
  ["behavioural", "Behavioural interview"],
  ["technical", "Technical interview"],
  ["competency", "Competency-based interview"],
  ["leadership", "Leadership interview"],
  ["situational", "Situational interview"],
  ["graduate", "Graduate interview"],
] as const;

export const DIFFICULTY = [
  ["foundation", "Foundation"],
  ["intermediate", "Intermediate"],
  ["advanced", "Advanced"],
] as const;

export const PRESENTATION_TYPES = [
  ["academic", "Academic presentation"],
  ["business", "Business presentation"],
  ["sales", "Sales presentation"],
  ["project", "Project presentation"],
  ["conference", "Conference presentation"],
  ["pitch", "Pitch presentation"],
  ["training", "Training presentation"],
  ["public_speaking", "General public speaking"],
] as const;

export const PRESENTATION_STYLES = [
  ["formal", "Formal and authoritative"],
  ["conversational", "Conversational and engaging"],
  ["persuasive", "Persuasive"],
  ["storytelling", "Storytelling"],
  ["instructional", "Instructional"],
] as const;

export function labelFor(list: readonly (readonly [string, string])[], value: unknown): string {
  return list.find(([v]) => v === value)?.[1] ?? String(value ?? "");
}

export const values = <T extends readonly (readonly [string, string])[]>(list: T) =>
  list.map(([v]) => v) as unknown as [T[number][0], ...T[number][0][]];
