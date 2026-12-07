"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { addDrill, addTask, deleteTask, toggleTask } from "./actions";

export type Task = { id: string; task_title: string; description: string; category: string | null; completed: boolean; source: string };

export function TaskList({ tasks }: { tasks: Task[] }) {
  const [pending, startTransition] = useTransition();
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => (
        <li key={t.id} className="flex gap-3 py-3">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-teal-500"
            checked={t.completed}
            disabled={pending}
            aria-label={`Mark "${t.task_title}" as ${t.completed ? "not done" : "done"}`}
            onChange={(e) => startTransition(() => toggleTask(t.id, e.target.checked))}
          />
          <div className="min-w-0 flex-1">
            <p className={clsx("text-sm font-medium", t.completed ? "text-muted line-through" : "text-ink")}>{t.task_title}</p>
            {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
            <p className="mt-1 text-xs text-muted">{[t.category, t.source === "report" ? "From a report" : t.source === "drill" ? "General exercise" : "Your task"].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" className="self-start rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-700" aria-label="Remove task" disabled={pending} onClick={() => startTransition(() => deleteTask(t.id))}>
            <Trash2 size={15} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AddTask() {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submit = () =>
    startTransition(async () => {
      const r = await addTask(text);
      if (r.error) setError(r.error);
      else {
        setText("");
        setError(null);
      }
    });
  return (
    <div>
      <div className="flex gap-2">
        <label htmlFor="new-task" className="sr-only">New task</label>
        <input id="new-task" className="input" placeholder="Add your own practice task" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), submit())} />
        <button type="button" className="btn btn-secondary shrink-0" onClick={submit} disabled={pending || text.trim().length < 3}><Plus size={16} aria-hidden /> Add</button>
      </div>
      {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

export function AddDrillButton({ index, added }: { index: number; added: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" disabled={pending || added} onClick={() => startTransition(() => addDrill(index))}>
      {added ? "In your plan" : <><Plus size={14} aria-hidden /> Add</>}
    </button>
  );
}
