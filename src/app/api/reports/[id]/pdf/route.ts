import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { ApiError, apiUser, handle, isUuid } from "@/lib/api";
import { sql } from "@/lib/db";
import { rubricFor, scoreBand, type CategoryResult, type ReportFeedback } from "@/lib/rubrics";
import type { SpeechMetrics } from "@/lib/metrics";
import { stripInvisible } from "@/lib/validation";

export const maxDuration = 30;

const NAVY = rgb(0.024, 0.082, 0.271);
const BRAND = rgb(0.122, 0.4, 1);
const MUTED = rgb(0.38, 0.42, 0.5);
const INK = rgb(0.07, 0.09, 0.15);
const LINE = rgb(0.88, 0.9, 0.94);

/** Standard PDF fonts only cover Western European characters; replace the rest safely. */
function safe(text: unknown) {
  return stripInvisible(String(text ?? ""))
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/×/g, "x")
    .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ]/g, "?");
}

class Writer {
  page!: PDFPage;
  y = 0;
  constructor(private doc: PDFDocument, public font: PDFFont, public bold: PDFFont) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([595, 842]);
    this.y = 800;
  }
  ensure(h: number) {
    if (this.y - h < 50) this.newPage();
  }
  wrap(text: string, font: PDFFont, size: number, width: number) {
    const lines: string[] = [];
    for (const para of safe(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > width && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  text(t: string, opts: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) {
    const size = opts.size ?? 10;
    const font = opts.font ?? this.font;
    const x = 50 + (opts.indent ?? 0);
    for (const line of this.wrap(t, font, size, 495 - (opts.indent ?? 0))) {
      this.ensure(size + 4);
      this.page.drawText(line, { x, y: this.y, size, font, color: opts.color ?? INK });
      this.y -= size + 4;
    }
    this.y -= opts.gap ?? 4;
  }
  heading(t: string) {
    this.ensure(40);
    this.y -= 8;
    this.text(t, { size: 13, font: this.bold, color: NAVY, gap: 6 });
  }
  bar(score: number | null) {
    this.ensure(10);
    this.page.drawRectangle({ x: 50, y: this.y, width: 495, height: 5, color: LINE });
    if (score != null) this.page.drawRectangle({ x: 50, y: this.y, width: 4.95 * score, height: 5, color: BRAND });
    this.y -= 14;
  }
}

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await apiUser();
  const { id } = await ctx.params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid report.");
  const rows = await sql`
    select e.*, s.title from evaluations e join preparation_sessions s on s.id = e.session_id
    where e.id = ${id} and e.user_id = ${user.id} and e.status = 'completed'`;
  const ev = rows[0];
  if (!ev) throw new ApiError(404, "Report not found.");
  const tasks = await sql`select task_title, description from practice_tasks where evaluation_id = ${id} and user_id = ${user.id} order by created_at`;

  const doc = await PDFDocument.create();
  doc.setTitle(`JLn SpeakSmart report - ${safe(ev.title)}`);
  doc.setAuthor("JLn SpeakSmart");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold);

  try {
    const png = await doc.embedPng(await readFile(path.join(process.cwd(), "public/brand/logo-96.png")));
    w.page.drawImage(png, { x: 50, y: 770, width: 40, height: 40 });
  } catch {
    // Logo is decorative.
  }
  w.page.drawText("JLn SpeakSmart", { x: 100, y: 792, size: 16, font: bold, color: NAVY });
  w.page.drawText("Prepare. Practise. Perform.", { x: 100, y: 776, size: 9, font, color: MUTED });
  w.y = 740;

  const type = String(ev.session_type);
  const overall = (ev.overall_score as number | null) ?? null;
  w.text(`${type === "interview" ? "Interview" : "Presentation"} performance report`, { size: 18, font: bold, color: NAVY });
  w.text(safe(ev.title), { size: 11, color: MUTED, gap: 2 });
  w.text(new Date(String(ev.created_at)).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" }), { size: 9, color: MUTED, gap: 12 });
  w.text(overall != null ? `Overall: ${overall}/100 (${scoreBand(overall).label})` : "Overall: not enough assessed categories to score", { size: 14, font: bold });

  const fb = (ev.detailed_feedback ?? {}) as ReportFeedback;
  w.text(fb.summary ?? "", { gap: 6 });
  if (fb.next_focus) w.text(`Focus next: ${fb.next_focus}`, { font: bold, color: BRAND });

  w.heading("Category scores");
  const rubric = rubricFor(type);
  for (const c of (ev.category_scores as CategoryResult[]) ?? []) {
    w.text(`${c.label ?? rubric.find((r) => r.key === c.key)?.label ?? c.key}: ${c.assessed && c.score != null ? `${c.score}/100` : "Not assessed"}`, { font: bold, gap: 2 });
    w.bar(c.assessed ? c.score : null);
    if (c.feedback) w.text(c.feedback, { size: 9.5 });
    if (c.evidence) w.text(`Evidence: ${c.evidence}`, { size: 9, color: MUTED, indent: 10 });
  }

  const m = (ev.metrics ?? {}) as Partial<SpeechMetrics>;
  w.heading("Speech measurements");
  w.text(
    [
      `Pace: ${m.words_per_minute ? `${m.words_per_minute} words per minute` : "not measured"}`,
      `Words: ${m.word_count ?? "-"}`,
      `Filler words: ${m.filler_count ?? "-"}`,
      `Long pauses: ${m.timestamps_available ? (m.long_pauses ?? 0) : "not measured"}`,
    ].join("   |   "),
    { size: 9.5 },
  );

  w.heading("Strengths");
  for (const s of (ev.strengths as ReportFeedback["strengths"]) ?? []) {
    w.text(s.title, { font: bold, gap: 1 });
    w.text(s.detail, { size: 9.5 });
  }
  w.heading("Areas to improve");
  for (const s of (ev.improvements as ReportFeedback["improvements"]) ?? []) {
    w.text(s.title, { font: bold, gap: 1 });
    w.text(s.detail, { size: 9.5, gap: 1 });
    if (s.suggestion) w.text(`Try: ${s.suggestion}`, { size: 9.5 });
  }

  if (type === "interview" && fb.answers?.length) {
    w.heading("Answer by answer");
    for (const a of fb.answers) {
      w.text(a.question, { font: bold, gap: 1 });
      if (a.star_applicable) {
        const have = (["situation", "task", "action", "result"] as const).map((k) => `${k[0].toUpperCase() + k.slice(1)} ${a.star[k] ? "yes" : "missing"}`);
        w.text(`STAR: ${have.join(", ")}`, { size: 9, color: MUTED, gap: 1 });
      }
      w.text(a.feedback, { size: 9.5, gap: 2 });
      if (a.stronger_answer) w.text(`Stronger answer outline: ${a.stronger_answer}`, { size: 9, color: MUTED, indent: 10 });
    }
  }

  if (fb.better_phrasing?.length) {
    w.heading("Stronger wording");
    for (const p of fb.better_phrasing) {
      w.text(`You said: ${p.original}`, { size: 9.5, color: MUTED, gap: 1 });
      w.text(`Try: ${p.improved}`, { size: 9.5, gap: 4 });
    }
  }
  if (tasks.length) {
    w.heading("Practice exercises");
    for (const t of tasks) {
      w.text(String(t.task_title), { font: bold, gap: 1 });
      w.text(String(t.description), { size: 9.5 });
    }
  }

  w.y -= 10;
  w.text("Scores are AI coaching estimates to guide practice, not official assessments. Accents are never scored, and no emotions or personality traits are inferred from video.", { size: 8, color: MUTED });

  const bytes = await doc.save();
  const name = `speaksmart-report-${new Date(String(ev.created_at)).toISOString().slice(0, 10)}.pdf`;
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
});
