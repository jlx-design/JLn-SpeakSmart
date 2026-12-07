import { z } from "zod";
import { EXPERIENCE_LEVELS, INTENDED_USES, LANGUAGES, values } from "@/lib/options";
import { cleanText } from "@/lib/validation";

export const profileSchema = z.object({
  full_name: z.string().min(2, "Enter your full name.").max(120),
  background: z.string().max(300),
  experience_level: z.enum(values(EXPERIENCE_LEVELS), { message: "Choose your experience level." }),
  primary_goal: z.string().min(3, "Tell us what you're preparing for.").max(300),
  preferred_language: z.enum(values(LANGUAGES), { message: "Choose a language." }),
  intended_use: z.enum(values(INTENDED_USES), { message: "Choose how you'll use JLn SpeakSmart." }),
});

export function readProfileForm(formData: FormData) {
  return profileSchema.safeParse({
    full_name: cleanText(formData.get("full_name"), 120),
    background: cleanText(formData.get("background"), 300),
    experience_level: formData.get("experience_level"),
    primary_goal: cleanText(formData.get("primary_goal"), 300),
    preferred_language: formData.get("preferred_language"),
    intended_use: formData.get("intended_use"),
  });
}

