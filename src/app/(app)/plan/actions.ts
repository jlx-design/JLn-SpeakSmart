"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireOnboarded } from "@/lib/dal";
import { cleanText } from "@/lib/validation";
import { DRILLS } from "./drills";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function toggleTask(taskId: string, completed: boolean) {
  const { user } = await requireOnboarded();
  if (!UUID.test(taskId)) return;
  await sql`update practice_tasks set completed = ${completed}, completed_at = case when ${completed} then now() else null end where id = ${taskId} and user_id = ${user.id}`;
  revalidatePath("/plan");
  revalidatePath("/dashboard");
}

export async function deleteTask(taskId: string) {
  const { user } = await requireOnboarded();
  if (!UUID.test(taskId)) return;
  await sql`delete from practice_tasks where id = ${taskId} and user_id = ${user.id}`;
  revalidatePath("/plan");
  revalidatePath("/dashboard");
}

export async function addTask(title: string): Promise<{ error?: string }> {
  const { user } = await requireOnboarded();
  const t = cleanText(title, 200);
  if (t.length < 3) return { error: "Describe the task in a few words." };
  const n = await sql`select count(*)::int as n from practice_tasks where user_id = ${user.id} and completed = false`;
  if (Number(n[0].n) >= 50) return { error: "Finish or remove some tasks before adding more." };
  await sql`insert into practice_tasks (user_id, task_title, source) values (${user.id}, ${t}, 'user')`;
  revalidatePath("/plan");
  return {};
}

export async function addDrill(index: number) {
  const { user } = await requireOnboarded();
  const d = DRILLS[index];
  if (!d) return;
  const exists = await sql`select 1 from practice_tasks where user_id = ${user.id} and task_title = ${d.title} and completed = false`;
  if (exists.length) return;
  await sql`insert into practice_tasks (user_id, task_title, description, category, source) values (${user.id}, ${d.title}, ${d.description}, ${d.category}, 'drill')`;
  revalidatePath("/plan");
}
