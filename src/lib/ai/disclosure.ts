import "server-only";
import { PROVIDERS, activeProvider, transcriptionProvider, type Provider } from "@/lib/ai/client";

const NOTES: Record<Provider, string> = {
  openai: "OpenAI does not use data sent through its API to train its models by default.",
  gemini:
    "We currently use Google's free Gemini service. On this free tier, Google may use the content sent to it (including recordings, frames and transcripts) to improve its products, and it may be read by Google's human reviewers. Don't include confidential information you aren't comfortable sharing.",
  groq: "Groq processes requests to return results and does not use API data to train models by default.",
};

/** Which AI company processes user content, in plain words for consent and privacy text. */
export function aiDisclosure() {
  const p = activeProvider();
  const t = transcriptionProvider();
  const names = [...new Set([p, t].filter(Boolean) as Provider[])];
  if (!names.length) return { label: "our AI provider", note: "" };
  return { label: names.map((n) => PROVIDERS[n].label).join(" and "), note: names.map((n) => NOTES[n]).join(" ") };
}
