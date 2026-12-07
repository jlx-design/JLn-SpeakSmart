export const SITE_NAME = "JLn SpeakSmart";
export const TAGLINE = "Prepare. Practise. Perform.";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Server-only checks for which integrations are configured. */
export const integrations = {
  database: () => Boolean(process.env.DATABASE_URL),
  auth: () => Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET),
  storage: () =>
    Boolean(process.env.STORAGE_ENDPOINT && process.env.STORAGE_ACCESS_KEY_ID && process.env.STORAGE_SECRET_ACCESS_KEY),
  ai: () => Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY),
};
