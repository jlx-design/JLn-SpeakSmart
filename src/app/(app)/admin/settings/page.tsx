import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { AdminForm } from "@/components/admin/admin-form";
import { getSettings } from "@/lib/settings";
import { PROVIDERS, activeProvider, type Provider } from "@/lib/ai/client";
import { updateAdminEmails, updateMaintenance, updateModels, updateUploads } from "../actions";

export const metadata: Metadata = { title: "Admin: settings" };

export default async function AdminSettings() {
  const s = await getSettings();
  const active = activeProvider();
  return (
    <>
      <PageHeader title="Platform settings" intro="Changes take effect immediately and are recorded in the audit log." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy-900">AI models</h2>
          <p className="mt-1 text-sm text-muted">
            The provider is chosen by which key is set in the hosting environment ({active ? `currently ${PROVIDERS[active].label}` : "none set"}). Leave a field blank to use the default shown.
          </p>
          <AdminForm action={updateModels} className="mt-4">
            <div className="grid gap-6 md:grid-cols-3">
              {(Object.keys(PROVIDERS) as Provider[]).map((p) => (
                <fieldset key={p} className="space-y-3">
                  <legend className="text-sm font-semibold text-ink">{PROVIDERS[p].label}{p === active ? " (active)" : ""}</legend>
                  {(["evaluation", "transcription", "coach"] as const).map((f) => (
                    <div key={f}>
                      <label className="label capitalize" htmlFor={`${p}.${f}`}>{f}</label>
                      <input id={`${p}.${f}`} name={`${p}.${f}`} className="input" defaultValue={s.model_overrides[p]?.[f] ?? ""} placeholder={PROVIDERS[p].defaults[f]} maxLength={80} />
                    </div>
                  ))}
                </fieldset>
              ))}
            </div>
          </AdminForm>
        </section>

        <section className="card p-6">
          <h2 className="font-semibold text-navy-900">Upload limits</h2>
          <AdminForm action={updateUploads} className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="max_document_mb">Max document size (MB, up to 20)</label>
              <input id="max_document_mb" name="max_document_mb" type="number" min={1} max={20} className="input" defaultValue={s.uploads.max_document_mb} />
            </div>
            <div>
              <label className="label" htmlFor="max_recording_mb">Max video size (MB)</label>
              <input id="max_recording_mb" name="max_recording_mb" type="number" min={10} max={2000} className="input" defaultValue={s.uploads.max_recording_mb} />
            </div>
          </AdminForm>
        </section>

        <section className="card p-6">
          <h2 className="font-semibold text-navy-900">Maintenance mode</h2>
          <p className="mt-1 text-sm text-muted">Shows a banner and pauses new sessions and reports. Existing data stays available.</p>
          <AdminForm action={updateMaintenance} className="mt-4 space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="enabled" defaultChecked={s.maintenance.enabled} className="size-4 accent-brand-500" /> Maintenance mode on
            </label>
            <div>
              <label className="label" htmlFor="message">Banner message</label>
              <input id="message" name="message" className="input" defaultValue={s.maintenance.message} maxLength={300} placeholder="We're making improvements and will be back shortly." />
            </div>
          </AdminForm>
        </section>

        <section className="card p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy-900">Admin emails</h2>
          <p className="mt-1 text-sm text-muted">Accounts created with these emails get admin access automatically. One per line.</p>
          <AdminForm action={updateAdminEmails} className="mt-4">
            <label className="label sr-only" htmlFor="emails">Admin emails</label>
            <textarea id="emails" name="emails" rows={3} className="input" defaultValue={s.admin_emails.join("\n")} />
          </AdminForm>
        </section>
      </div>
    </>
  );
}
