import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";

export const metadata: Metadata = { title: "Admin: audit log" };

export default async function AdminAudit() {
  const rows = await sql`
    select a.action, a.justification, a.metadata, a.created_at, ap.email as admin_email, tp.email as target_email
    from admin_audit_log a left join profiles ap on ap.id = a.admin_id left join profiles tp on tp.id = a.target_user_id
    order by a.created_at desc limit 200`;
  return (
    <>
      <PageHeader title="Audit log" intro="Every admin change, newest first." />
      <ul className="card divide-y divide-line">
        {rows.map((r, i) => (
          <li key={i} className="p-4 text-sm">
            <p className="font-medium text-ink">
              {String(r.action).replaceAll("_", " ")}
              {r.target_email ? <span className="font-normal text-muted"> · {String(r.target_email)}</span> : null}
            </p>
            <p className="text-xs text-muted">
              {new Date(String(r.created_at)).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} by {String(r.admin_email ?? "unknown")}
              {r.justification ? ` · Reason: ${String(r.justification)}` : ""}
            </p>
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs text-muted">{JSON.stringify(r.metadata)}</pre>
          </li>
        ))}
        {!rows.length && <li className="p-6 text-sm text-muted">No admin actions yet.</li>}
      </ul>
    </>
  );
}
