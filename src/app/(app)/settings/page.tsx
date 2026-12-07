import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";
import { aiDisclosure } from "@/lib/ai/disclosure";
import { DeleteAccountForm, PasswordForm, PrivacyForm } from "./settings-forms";

export const metadata: Metadata = { title: "Account settings" };

export default async function SettingsPage() {
  const { profile } = await requireOnboarded();
  return (
    <>
      <PageHeader title="Account settings" intro="Manage privacy, consent, data retention and security." />
      <p className="-mt-4 mb-6 text-sm text-muted">Your data in one file: <a href="/api/account/export" className="font-semibold text-brand-600 hover:underline">download a copy (JSON)</a>.</p>
      <div className="max-w-3xl space-y-6">
        <PrivacyForm
          recording={Boolean(profile.recording_consent_at)}
          ai={Boolean(profile.ai_processing_consent_at)}
          training={profile.training_consent}
          retention={profile.retention_days}
          aiLabel={aiDisclosure().label}
          aiNote={aiDisclosure().note}
        />
        <PasswordForm />
        <DeleteAccountForm />
      </div>
    </>
  );
}
