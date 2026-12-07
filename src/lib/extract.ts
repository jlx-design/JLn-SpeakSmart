import "server-only";
import { stripInvisible } from "@/lib/validation";

export const MAX_EXTRACTED_CHARS = 60_000;

function startsWith(bytes: Uint8Array, sig: number[]) {
  return sig.every((b, i) => bytes[i] === b);
}

/** Confirms the file content matches its declared type (not just the extension). */
export function sniffMatches(bytes: Uint8Array, ext: string): boolean {
  if (ext === "pdf") return startsWith(bytes, [0x25, 0x50, 0x44, 0x46]); // %PDF
  if (ext === "docx" || ext === "pptx") return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]); // zip
  if (ext === "txt") {
    const sample = bytes.subarray(0, 4096);
    return !sample.includes(0); // no NUL bytes in text
  }
  return false;
}

function tidy(text: string) {
  return stripInvisible(text)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

async function extractPptx(bytes: Uint8Array) {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);
  const num = (p: string) => Number(/(\d+)\.xml$/.exec(p)?.[1] ?? 0);
  const slides = Object.keys(zip.files).filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a, b) => num(a) - num(b));
  if (slides.length > 300) throw new Error("Too many slides.");
  const out: string[] = [];
  for (const path of slides) {
    const xml = await zip.file(path)!.async("string");
    const paras = xml.split(/<\/a:p>/).map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join("")).filter(Boolean);
    let notes = "";
    const notesPath = `ppt/notesSlides/notesSlide${num(path)}.xml`;
    if (zip.file(notesPath)) {
      const nx = await zip.file(notesPath)!.async("string");
      notes = nx.split(/<\/a:p>/).map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join("")).filter((t) => t && !/^\d+$/.test(t)).join("\n");
    }
    out.push(`Slide ${num(path)}:\n${paras.join("\n")}${notes ? `\nSpeaker notes:\n${notes}` : ""}`);
  }
  return out.join("\n\n");
}

/** Extracts plain text from an uploaded document. */
export async function extractText(bytes: Uint8Array, ext: string): Promise<string> {
  if (!sniffMatches(bytes, ext)) throw new Error("The file content does not match its type.");
  if (ext === "txt") return tidy(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
  if (ext === "pdf") {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await pdfText(pdf, { mergePages: true });
    return tidy(text);
  }
  if (ext === "docx") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return tidy(value);
  }
  if (ext === "pptx") return tidy(await extractPptx(bytes));
  throw new Error("Unsupported file type.");
}
