"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Plus, Sparkles, Trash2, Upload, Video, ListChecks } from "lucide-react";
import { postJson, putWithProgress } from "@/lib/client/media";
import { DOCUMENT_CATEGORIES, EXT_TO_MIME, extensionOf, formatBytes } from "@/lib/files";
import { addQuestion, deleteQuestion, deleteSession, toggleQuestion } from "./actions";

export type DocItem = { id: string; file_name: string; file_size: number; category: string | null; extraction_status: string; chars: number };

function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, setError, run };
}

export function DocumentsPanel({ sessionId, type, docs }: { sessionId: string; type: "interview" | "presentation"; docs: DocItem[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const categories = DOCUMENT_CATEGORIES[type];
  const [category, setCategory] = useState<string>(categories[0][0]);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, setError, run } = useBusy();
  const accept = type === "interview" ? ".pdf,.docx,.txt" : ".pdf,.docx,.pptx,.txt";

  const upload = (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    const ext = extensionOf(file.name);
    if (!EXT_TO_MIME[ext] || (type === "interview" && ext === "pptx")) {
      setError(`Upload a ${type === "interview" ? "PDF, DOCX or TXT" : "PDF, DOCX, PPTX or TXT"} file.`);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError(`Files can be up to 20 MB. This one is ${formatBytes(file.size)}.`);
      return;
    }
    run(`Uploading ${file.name}…`, async () => {
      setProgress(0);
      const r = await postJson<{ id: string; uploadUrl: string; contentType: string }>("/api/documents", { sessionId, fileName: file.name, size: file.size, category });
      await putWithProgress(r.uploadUrl, file, r.contentType, setProgress);
      const done = await postJson<{ status: string; message?: string }>(`/api/documents/${r.id}/complete`);
      if (done.status !== "completed") setMessage(done.message ?? "We couldn't read text from this file.");
      router.refresh();
    }).finally(() => {
      if (input.current) input.current.value = "";
    });
  };

  const remove = (id: string) => run("Removing…", async () => {
    await postJson(`/api/documents/${id}`, undefined, "DELETE");
    router.refresh();
  });

  return (
    <section className="card p-6">
      <h2 className="font-semibold text-navy-900">{type === "interview" ? "CV and job description" : "Outline, slides and notes"}</h2>
      <p className="mt-1 text-sm text-muted">
        {type === "interview"
          ? "Add your CV and the job description so questions and feedback match the role."
          : "Add your outline, slides or notes so feedback can check your delivery against them."}
      </p>
      <ul className="mt-4 space-y-2">
        {docs.map((d) => (
          <li key={d.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <FileText size={18} className="shrink-0 text-brand-600" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{d.file_name}</p>
              <p className="text-xs text-muted">
                {categories.find(([v]) => v === d.category)?.[1] ?? "Other"} · {formatBytes(Number(d.file_size))} ·{" "}
                {d.extraction_status === "completed" ? (
                  <span className="text-teal-700">Text ready</span>
                ) : d.extraction_status === "failed" ? (
                  <span className="text-red-700">No readable text</span>
                ) : (
                  <span>Processing</span>
                )}
              </p>
            </div>
            <button type="button" onClick={() => remove(d.id)} disabled={Boolean(busy)} className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${d.file_name}`}>
              <Trash2 size={16} aria-hidden />
            </button>
          </li>
        ))}
        {!docs.length && <li className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">No documents yet. They&apos;re optional but improve your feedback.</li>}
      </ul>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-40 flex-1">
          <label className="label" htmlFor="doc-category">Document type</label>
          <select id="doc-category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-secondary" disabled={Boolean(busy)} onClick={() => input.current?.click()}>
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Upload size={16} aria-hidden />} Upload file
        </button>
        <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
      <p className="mt-2 text-xs text-muted">{type === "interview" ? "PDF, DOCX or TXT" : "PDF, DOCX, PPTX or TXT"}, up to 20 MB. Stored privately.</p>
      {busy && (
        <div className="mt-3">
          <p className="text-sm text-muted">{busy}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-brand-500 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        </div>
      )}
      {message && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </section>
  );
}

export type QuestionItem = { id: string; question: string; rationale: string | null; selected: boolean; is_follow_up: boolean; source: string; answered: boolean };

export function QuestionsPanel({ sessionId, questions, aiReady, hasDocs }: { sessionId: string; questions: QuestionItem[]; aiReady: boolean; hasDocs: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState("");
  const { busy, error, setError, run } = useBusy();

  const generate = (mode: "ai" | "bank") =>
    run(mode === "ai" ? "Writing questions tailored to this role…" : "Adding the standard question set…", async () => {
      await postJson(`/api/sessions/${sessionId}/questions`, { mode });
      router.refresh();
    });

  const add = () =>
    startTransition(async () => {
      const r = await addQuestion(sessionId, text);
      if (r.error) setError(r.error);
      else {
        setText("");
        setError(null);
      }
    });

  const selected = questions.filter((q) => q.selected);
  const answered = selected.filter((q) => q.answered).length;

  return (
    <section id="questions" className="card scroll-mt-24 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-navy-900">Interview questions</h2>
          <p className="mt-1 text-sm text-muted">
            {questions.length ? `${selected.length} selected · ${answered} answered` : "Create a question set, then practise them one at a time."}
          </p>
        </div>
        {selected.length > 0 && (
          <Link href={`/sessions/${sessionId}/record`} className="btn btn-primary">
            <Video size={16} aria-hidden /> {answered ? "Continue mock interview" : "Start mock interview"}
          </Link>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary" disabled={Boolean(busy) || !aiReady} onClick={() => generate("ai")} title={aiReady ? undefined : "AI is awaiting configuration"}>
          <Sparkles size={16} aria-hidden /> {questions.some((q) => q.source === "ai") ? "Regenerate AI questions" : "Generate tailored questions"}
        </button>
        <button type="button" className="btn btn-ghost" disabled={Boolean(busy)} onClick={() => generate("bank")}>
          <ListChecks size={16} aria-hidden /> Use standard questions
        </button>
      </div>
      {!aiReady && <p className="mt-2 text-xs text-muted">Tailored AI questions are awaiting configuration. The standard set works now.</p>}
      {aiReady && !hasDocs && <p className="mt-2 text-xs text-muted">Tip: upload your CV and the job description first for more relevant questions.</p>}
      {busy && <p className="mt-3 flex items-center gap-2 text-sm text-brand-700"><Loader2 size={16} className="animate-spin" aria-hidden /> {busy}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {questions.length > 0 && (
        <ol className="mt-5 space-y-2">
          {questions.map((q, i) => (
            <li key={q.id} className={clsx("flex gap-3 rounded-xl border border-line p-3", q.is_follow_up && "ml-6 border-dashed", !q.selected && "opacity-60")}>
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-brand-500"
                checked={q.selected}
                aria-label={`Include question ${i + 1}`}
                onChange={(e) => startTransition(() => toggleQuestion(sessionId, q.id, e.target.checked))}
                disabled={pending}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{q.is_follow_up && <span className="mr-1 text-brand-600">Follow-up:</span>}{q.question}</p>
                {q.rationale && <p className="mt-1 text-xs text-muted">{q.rationale}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                  {q.answered ? <span className="inline-flex items-center gap-1 text-teal-700"><CheckCircle2 size={13} aria-hidden /> Answered</span> : <span className="text-muted">Not answered</span>}
                  {q.selected && <Link href={`/sessions/${sessionId}/record?q=${q.id}`} className="font-medium text-brand-600 hover:underline">{q.answered ? "Re-record" : "Record answer"}</Link>}
                  {q.source === "user" && <span className="text-muted">Your question</span>}
                </div>
              </div>
              <button type="button" onClick={() => startTransition(() => deleteQuestion(sessionId, q.id))} disabled={pending} className="self-start rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-700" aria-label="Delete question">
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-4 flex gap-2">
        <label htmlFor="own-question" className="sr-only">Add your own question</label>
        <input id="own-question" className="input" placeholder="Add your own question" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} />
        <button type="button" className="btn btn-secondary shrink-0" onClick={add} disabled={pending || text.trim().length < 8}>
          <Plus size={16} aria-hidden /> Add
        </button>
      </div>
    </section>
  );
}

export function ActionButton({ url, body, label, busyLabel, redirectTo, className, icon, method = "POST", confirmText, disabled }: {
  url: string;
  body?: unknown;
  label: string;
  busyLabel: string;
  redirectTo?: (data: Record<string, unknown>) => string;
  className?: string;
  icon?: "sparkles" | "trash";
  method?: string;
  confirmText?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const { busy, error, run } = useBusy();
  const click = () => {
    if (confirmText && !armed) {
      setArmed(true);
      setTimeout(() => setArmed(false), 4000);
      return;
    }
    run(busyLabel, async () => {
      const data = await postJson<Record<string, unknown>>(url, body, method);
      if (redirectTo) router.push(redirectTo(data));
      else router.refresh();
    });
  };
  const Icon = icon === "trash" ? Trash2 : Sparkles;
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" className={className ?? "btn btn-secondary"} onClick={click} disabled={Boolean(busy) || disabled}>
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : icon ? <Icon size={16} aria-hidden /> : null}
        {busy ? busyLabel : armed ? confirmText : label}
      </button>
      {error && <span role="alert" className="max-w-xs text-xs text-red-700">{error}</span>}
    </span>
  );
}

export function DeleteSessionButton({ sessionId }: { sessionId: string }) {
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={clsx("btn", armed ? "btn-danger" : "btn-ghost")}
      disabled={pending}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          setTimeout(() => setArmed(false), 5000);
          return;
        }
        startTransition(() => deleteSession(sessionId));
      }}
    >
      {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : armed ? <AlertTriangle size={16} aria-hidden /> : <Trash2 size={16} aria-hidden />}
      {armed ? "Tap again to delete everything" : "Delete session"}
    </button>
  );
}
