import { z } from "zod";
import { DIFFICULTY, EXPERIENCE_LEVELS, INTERVIEW_TYPES, PRESENTATION_STYLES, PRESENTATION_TYPES, values } from "@/lib/options";
import { cleanText } from "@/lib/validation";

export const interviewSchema = z.object({
  job_title: z.string().min(2, "Enter the job title.").max(150),
  company: z.string().max(150),
  industry: z.string().min(2, "Enter the industry.").max(120),
  experience_level: z.enum(values(EXPERIENCE_LEVELS), { message: "Choose an experience level." }),
  interview_type: z.enum(values(INTERVIEW_TYPES), { message: "Choose an interview type." }),
  duration_minutes: z.coerce.number({ message: "Choose a duration." }).int().min(5).max(90),
  difficulty: z.enum(values(DIFFICULTY), { message: "Choose a difficulty." }),
});

export const presentationSchema = z.object({
  title: z.string().min(2, "Enter a presentation title.").max(200),
  topic: z.string().min(2, "Enter the topic.").max(300),
  audience: z.string().min(2, "Describe your audience.").max(300),
  purpose: z.string().min(2, "Describe the purpose.").max(500),
  presentation_type: z.enum(values(PRESENTATION_TYPES), { message: "Choose a presentation type." }),
  style: z.enum(values(PRESENTATION_STYLES), { message: "Choose a style." }),
  duration_minutes: z.coerce.number({ message: "Enter a duration." }).int().min(1, "At least 1 minute.").max(90, "At most 90 minutes."),
  objectives: z.string().max(1500),
});

export function readInterview(fd: FormData) {
  return interviewSchema.safeParse({
    job_title: cleanText(fd.get("job_title"), 150),
    company: cleanText(fd.get("company"), 150),
    industry: cleanText(fd.get("industry"), 120),
    experience_level: fd.get("experience_level"),
    interview_type: fd.get("interview_type"),
    duration_minutes: fd.get("duration_minutes"),
    difficulty: fd.get("difficulty"),
  });
}

export function readPresentation(fd: FormData) {
  return presentationSchema.safeParse({
    title: cleanText(fd.get("title"), 200),
    topic: cleanText(fd.get("topic"), 300),
    audience: cleanText(fd.get("audience"), 300),
    purpose: cleanText(fd.get("purpose"), 500),
    presentation_type: fd.get("presentation_type"),
    style: fd.get("style"),
    duration_minutes: fd.get("duration_minutes"),
    objectives: cleanText(fd.get("objectives"), 1500),
  });
}
