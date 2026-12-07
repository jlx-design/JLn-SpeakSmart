import "server-only";
import { sql } from "@/lib/db";

export type SessionRow = {
  id: string;
  session_type: "interview" | "presentation";
  title: string;
  configuration: Record<string, unknown>;
  status: string;
  created_at: string;
  latest_score: number | null;
};

export type TypeStats = { count: number; evaluated: number; average: number | null; latest: number | null; change: number | null };
export type TrendPoint = { date: string; interview: number | null; presentation: number | null };

export async function getDashboardData(userId: string) {
  const [statsRows, trendRows, recent, tasks, weakAreas] = await Promise.all([
    sql`
      with s as (select session_type, count(*)::int as n from preparation_sessions where user_id = ${userId} group by 1),
      e as (
        select session_type, overall_score, created_at,
               row_number() over (partition by session_type order by created_at desc) as rn_desc,
               row_number() over (partition by session_type order by created_at asc) as rn_asc
        from evaluations where user_id = ${userId} and overall_score is not null
      )
      select t.session_type,
             coalesce((select n from s where s.session_type = t.session_type), 0) as sessions,
             (select count(*)::int from e where e.session_type = t.session_type) as evaluated,
             (select round(avg(overall_score))::int from e where e.session_type = t.session_type) as average,
             (select overall_score from e where e.session_type = t.session_type and rn_desc = 1) as latest,
             (select overall_score from e where e.session_type = t.session_type and rn_asc = 1) as first
      from (values ('interview'::session_type), ('presentation'::session_type)) as t(session_type)`,
    sql`
      select to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at, session_type, overall_score
      from evaluations where user_id = ${userId} and overall_score is not null
      order by created_at asc limit 60`,
    sql`
      select s.id, s.session_type, s.title, s.configuration, s.status, s.created_at,
             (select overall_score from evaluations e where e.session_id = s.id and e.user_id = ${userId} order by created_at desc limit 1) as latest_score
      from preparation_sessions s where s.user_id = ${userId}
      order by s.created_at desc limit 6`,
    sql`
      select id, task_title, description, category from practice_tasks
      where user_id = ${userId} and completed = false order by created_at desc limit 5`,
    sql`
      with recent as (select category_scores, session_type from evaluations where user_id = ${userId} order by created_at desc limit 10)
      select c->>'category' as category, r.session_type, round(avg((c->>'score')::numeric))::int as score, count(*)::int as n
      from recent r, jsonb_array_elements(r.category_scores) c
      where jsonb_typeof(c->'score') = 'number'
      group by 1, 2 order by score asc limit 4`,
  ]);

  const stats: Record<"interview" | "presentation", TypeStats> = {
    interview: { count: 0, evaluated: 0, average: null, latest: null, change: null },
    presentation: { count: 0, evaluated: 0, average: null, latest: null, change: null },
  };
  for (const r of statsRows) {
    const key = r.session_type as "interview" | "presentation";
    const latest = (r.latest as number | null) ?? null;
    const first = (r.first as number | null) ?? null;
    stats[key] = {
      count: Number(r.sessions),
      evaluated: Number(r.evaluated),
      average: (r.average as number | null) ?? null,
      latest,
      change: latest != null && first != null && Number(r.evaluated) > 1 ? latest - first : null,
    };
  }

  const trend: TrendPoint[] = trendRows.map((r) => ({
    date: String(r.created_at),
    interview: r.session_type === "interview" ? Number(r.overall_score) : null,
    presentation: r.session_type === "presentation" ? Number(r.overall_score) : null,
  }));

  return {
    stats,
    trend,
    recent: recent as unknown as SessionRow[],
    tasks: tasks as { id: string; task_title: string; description: string; category: string | null }[],
    weakAreas: weakAreas as { category: string; session_type: string; score: number; n: number }[],
  };
}

export async function getSessionForUser(userId: string, sessionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return null;
  const rows = await sql`select * from preparation_sessions where id = ${sessionId} and user_id = ${userId}`;
  return (rows[0] as unknown as SessionRow | undefined) ?? null;
}
