import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";
import { AdminForm } from "@/components/admin/admin-form";
import { updateUser } from "../actions";

export const metadata: Metadata = { title: "Admin: users" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const term = (q ?? "").trim().slice(0, 100);
  const like = `%${term.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  // Account metadata and counts only. Content (recordings, documents, transcripts, reports) is never read here.
  const [users, plans] = await Promise.all([
    sql`
      select p.id, p.email, p.full_name, p.plan_id, p.role, p.created_at, p.onboarded_at,
        (select count(*)::int from preparation_sessions s where s.user_id = p.id) as sessions,
        (select count(*)::int from evaluations e where e.user_id = p.id and e.status = 'completed') as reports,
        (select max(created_at) from usage_events u where u.user_id = p.id) as last_active,
        coalesce((select sum(size_bytes) from recordings r where r.user_id = p.id), 0) + coalesce((select sum(file_size) from documents d where d.user_id = p.id), 0) as bytes
      from profiles p
      where ${term} = '' or p.email ilike ${like} or p.full_name ilike ${like}
      order by p.created_at desc limit 100`,
    sql`select id, name from plans order by sort_order`,
  ]);

  return (
    <>
      <PageHeader title="Users" intro="Manage plans and roles. Every change needs a reason and is recorded in the audit log." />
      <form className="mb-5 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search users</label>
        <input id="q" name="q" defaultValue={term} className="input max-w-sm" placeholder="Search by email or name" />
        <button className="btn btn-secondary">Search</button>
      </form>
      <ul className="space-y-3">
        {users.map((u) => (
          <li key={String(u.id)} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{String(u.full_name ?? "No name")}</p>
                <p className="truncate text-sm text-muted">{String(u.email ?? "")}</p>
                <p className="mt-1 text-xs text-muted">
                  Joined {new Date(String(u.created_at)).toLocaleDateString("en-GB")} · {u.onboarded_at ? "Onboarded" : "Not onboarded"} · {Number(u.sessions)} sessions · {Number(u.reports)} reports ·{" "}
                  {(Number(u.bytes) / 1024 / 1024).toFixed(1)} MB stored
                  {u.last_active ? ` · last active ${new Date(String(u.last_active)).toLocaleDateString("en-GB")}` : ""}
                </p>
              </div>
              {u.role === "admin" && <span className="rounded-full bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white">Admin</span>}
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand-600">Change plan or role</summary>
              <AdminForm action={updateUser} className="mt-3">
                <input type="hidden" name="user_id" value={String(u.id)} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor={`plan-${u.id}`}>Plan</label>
                    <select id={`plan-${u.id}`} name="plan_id" className="input" defaultValue={String(u.plan_id)}>
                      {plans.map((p) => <option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor={`role-${u.id}`}>Role</label>
                    <select id={`role-${u.id}`} name="role" className="input" defaultValue={String(u.role)}>
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor={`reason-${u.id}`}>Reason</label>
                    <input id={`reason-${u.id}`} name="reason" className="input" placeholder="e.g. Beta tester upgrade" maxLength={300} />
                  </div>
                </div>
              </AdminForm>
            </details>
          </li>
        ))}
        {!users.length && <li className="card p-6 text-sm text-muted">No users found.</li>}
      </ul>
      <p className="mt-4 text-xs text-muted">Admins cannot open users&apos; recordings, documents, transcripts or reports. Users can delete their own data in Settings.</p>
    </>
  );
}
