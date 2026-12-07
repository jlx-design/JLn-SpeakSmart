"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, Send, Trash2 } from "lucide-react";
import { postJson } from "@/lib/client/media";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = [
  "What should I focus on before my next interview?",
  "Help me write a STAR answer about teamwork",
  "How can I reduce filler words?",
  "Give me a 10-minute warm-up routine before I present",
];

export function CoachChat({ initial, reportId, ready }: { initial: Msg[]; reportId: string | null; ready: boolean }) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [messages.length, busy]);

  const send = async (value: string) => {
    const m = value.trim();
    if (!m || busy) return;
    setError(null);
    setText("");
    setMessages((p) => [...p, { role: "user", content: m }]);
    setBusy(true);
    try {
      const r = await postJson<{ reply: string }>("/api/coach", { message: m, reportId });
      setMessages((p) => [...p, { role: "assistant", content: r.reply }]);
    } catch (err) {
      setError((err as Error).message);
      setText(m);
      setMessages((p) => p.slice(0, -1));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    await postJson("/api/coach", undefined, "DELETE").catch(() => {});
    setMessages([]);
  };

  return (
    <div className="card flex min-h-[28rem] flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
        {!messages.length && (
          <div className="py-6 text-center">
            <p className="font-medium text-ink">Ask anything about interviews or presenting.</p>
            <p className="mt-1 text-sm text-muted">The coach uses your recent reports to give personal advice.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (
                <button key={s} type="button" className="rounded-full bg-surface px-3.5 py-2 text-sm text-ink ring-1 ring-line hover:bg-brand-50" onClick={() => send(s)} disabled={!ready || busy}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={clsx("max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm", m.role === "user" ? "bg-brand-500 text-white" : "bg-surface text-ink ring-1 ring-line")}>
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" aria-hidden /> Thinking…</p>
        )}
        <div ref={end} />
      </div>
      {error && <p role="alert" className="mx-5 mb-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form
        className="flex gap-2 border-t border-line p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label htmlFor="coach-input" className="sr-only">Message</label>
        <textarea
          id="coach-input"
          rows={1}
          className="input max-h-40 resize-none"
          placeholder={ready ? "Ask the coach…" : "The AI coach is awaiting configuration"}
          value={text}
          maxLength={2000}
          disabled={!ready}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={!ready || busy || !text.trim()} aria-label="Send">
          <Send size={16} aria-hidden />
        </button>
        {messages.length > 0 && (
          <button type="button" className="btn btn-ghost shrink-0" onClick={clear} aria-label="Clear conversation" title="Clear conversation">
            <Trash2 size={16} aria-hidden />
          </button>
        )}
      </form>
    </div>
  );
}
