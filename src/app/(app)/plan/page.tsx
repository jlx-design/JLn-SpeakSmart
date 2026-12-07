import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";
import { AddDrillButton, AddTask, TaskList, type Task } from "./plan-client";
import { DRILLS } from "./drills";

export const metadata: Metadata = { title: "Practice plan" };

export default async function PlanPage() {
  const { user } = await requireOnboarded();
  const rows = (await sql`
    select id, task_title, description, category, completed, source from practice_tasks
    where user_id = ${user.id} order by completed asc, coalesce(completed_at, created_at) desc limit 200`) as unknown as Task[];
  const open = rows.filter((t) => !t.completed);
  const done = rows.filter((t) => t.completed);
  const total = rows.length;

  return (
    <>
      <PageHeader title="Practice plan" intro="Exercises from your reports and your own goals. Tick them off as you go." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold text-navy-900">To do</h2>
              {total > 0 && <span className="text-sm text-muted">{done.length} of {total} done</span>}
            </div>
            {total > 0 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
                <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-teal-400" style={{ width: `${Math.round((done.length / total) * 100)}%` }} />
              </div>
            )}
            <div className="mt-2">{open.length ? <TaskList tasks={open} /> : <p className="py-4 text-sm text-muted">Nothing to do right now. Get a report or add an exercise.</p>}</div>
            <div className="mt-3"><AddTask /></div>
          </section>
          {done.length > 0 && (
            <section className="card p-6">
              <h2 className="font-semibold text-navy-900">Completed</h2>
              <div className="mt-2"><TaskList tasks={done} /></div>
            </section>
          )}
        </div>
        <section className="card h-fit p-6">
          <h2 className="font-semibold text-navy-900">General exercises</h2>
          <p className="mt-1 text-sm text-muted">Useful for anyone. Add the ones that fit your goals.</p>
          <ul className="mt-4 space-y-4">
            {DRILLS.map((d, i) => (
              <li key={d.title} className="flex gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{d.title}</p>
                  <p className="text-sm text-muted">{d.description}</p>
                </div>
                <AddDrillButton index={i} added={open.some((t) => t.task_title === d.title)} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
