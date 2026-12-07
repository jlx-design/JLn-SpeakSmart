import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";
import { DeleteAccountForm, PasswordForm, PrivacyForm } from "./settings-forms";

export const metadata: Metadata = { title: "Account settings" };

export default async function SettingsPage() {
  const { profile } = await requireOnboarded();
  return (
    <>
      <PageHeader title="Account settings" intro="Manage privacy, consent, data retention and security." />
      <div className="max-w-3xl space-y-6">
        <PrivacyForm
          recording={Boolean(profile.recording_consent_at)}
          ai={Boolean(profile.ai_processing_consent_at)}
          training={profile.training_consent}
          retention={profile.retention_days}
        />
        <PasswordForm />
        <DeleteAccountForm />
      </div>
    </>
  );
}
