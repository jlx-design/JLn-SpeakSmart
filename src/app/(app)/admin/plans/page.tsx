import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";
import { AdminForm } from "@/components/admin/admin-form";
import { updatePlan } from "../actions";

export const metadata: Metadata = { title: "Admin: plans" };

export default async function AdminPlans() {
  const plans = await sql`select p.*, (select count(*)::int from profiles pr where pr.plan_id = p.id) as users from plans p order by sort_order`;
  return (
    <>
      <PageHeader title="Plans and limits" intro="Limits are enforced for every user on the plan. Payments are not connected yet, so paid plans can only be assigned by an admin." />
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((p) => (
          <section key={String(p.id)} className="card p-6">
            <h2 className="font-semibold text-navy-900">{String(p.name)} <span className="text-sm font-normal text-muted">· {Number(p.users)} users</span></h2>
            <AdminForm action={updatePlan} className="mt-4 space-y-3">
              <input type="hidden" name="id" value={String(p.id)} />
              <div>
                <label className="label" htmlFor={`d-${p.id}`}>Description</label>
                <input id={`d-${p.id}`} name="description" className="input" defaultValue={String(p.description)} maxLength={300} />
              </div>
              <div>
                <label className="label" htmlFor={`s-${p.id}`}>Sessions per month</label>
                <input id={`s-${p.id}`} name="monthly_sessions" type="number" min={0} className="input" defaultValue={p.monthly_sessions == null ? "" : Number(p.monthly_sessions)} placeholder="Blank = unlimited" />
              </div>
              <div>
                <label className="label" htmlFor={`m-${p.id}`}>Max recording length (minutes)</label>
                <input id={`m-${p.id}`} name="max_recording_minutes" type="number" min={1} max={180} className="input" defaultValue={Number(p.max_recording_minutes)} />
              </div>
              <div>
                <label className="label" htmlFor={`st-${p.id}`}>Storage (MB)</label>
                <input id={`st-${p.id}`} name="storage_mb" type="number" min={10} className="input" defaultValue={Number(p.storage_mb)} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="is_active" defaultChecked={Boolean(p.is_active)} className="size-4 accent-brand-500" /> Active
              </label>
            </AdminForm>
          </section>
        ))}
      </div>
    </>
  );
}
