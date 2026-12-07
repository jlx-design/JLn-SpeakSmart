import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use at most 128 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");
export const otpSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email.");

/**
 * Invisible or placeholder characters that some editors paste along with text,
 * such as the object replacement character (shown as "OBJ"), zero-width spaces
 * and byte order marks.
 */
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\uFFF9-\uFFFD]/g;

/** Removes control and invisible characters from text for storage or display. */
export function stripInvisible(value: string): string {
  return value.replace(/\r\n?/g, "\n").replace(INVISIBLE, "");
}

/** Removes control characters and trims user-provided free text. */
export function cleanText(value: FormDataEntryValue | null, max = 500): string {
  return stripInvisible(String(value ?? "")).trim().slice(0, max);
}

export type FormState = { error?: string; fieldErrors?: Record<string, string>; message?: string; email?: string } | null;

export function firstErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
