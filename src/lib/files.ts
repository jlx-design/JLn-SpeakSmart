/** Shared by browser and server: what users may upload. */
export const DOCUMENT_TYPES: Record<string, { ext: string; label: string }> = {
  "application/pdf": { ext: "pdf", label: "PDF" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { ext: "docx", label: "Word (DOCX)" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { ext: "pptx", label: "PowerPoint (PPTX)" },
  "text/plain": { ext: "txt", label: "Text" },
};

export const EXT_TO_MIME: Record<string, string> = Object.fromEntries(
  Object.entries(DOCUMENT_TYPES).map(([mime, { ext }]) => [ext, mime]),
);

export const DOCUMENT_CATEGORIES = {
  interview: [
    ["cv", "CV or résumé"],
    ["job_description", "Job description"],
    ["cover_letter", "Cover letter"],
    ["company_info", "Company information"],
    ["other", "Other notes"],
  ],
  presentation: [
    ["outline", "Outline or script"],
    ["slides", "Slides"],
    ["notes", "Speaker notes"],
    ["brief", "Brief or rubric"],
    ["other", "Other material"],
  ],
} as const;

export const VIDEO_MIME = /^video\/(webm|mp4|quicktime|x-matroska|ogg)$/;
export const AUDIO_MIME = /^audio\/(webm|mp4|ogg|wav|x-wav|mpeg|mp3|m4a|x-m4a|aac)$/;
export const IMAGE_MIME = /^image\/jpeg$/;

export function extensionOf(name: string) {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
