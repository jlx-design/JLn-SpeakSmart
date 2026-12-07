import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getProfile, requireUser } from "@/lib/dal";
import { OnboardingForm } from "./onboarding-form";
import { aiDisclosure } from "@/lib/ai/disclosure";

export const metadata: Metadata = { title: "Set up your coaching" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const profile = await getProfile(user);
  if (profile.onboarded_at) redirect("/dashboard");
  return (
    <div className="min-h-dvh bg-surface">
      <header className="border-b border-line bg-white">
        <div className="container-page flex h-16 items-center">
          <Logo href="/onboarding" />
        </div>
      </header>
      <main className="container-page max-w-2xl py-10 sm:py-14">
        <p className="eyebrow">Welcome</p>
        <h1 className="mt-2 text-3xl font-bold text-navy-900">Let&apos;s set up your coaching</h1>
        <p className="mt-2 text-muted">This helps us tailor questions and feedback to you. You can change any of it later in your profile.</p>
        <OnboardingForm defaultName={profile.full_name ?? user.name} aiLabel={aiDisclosure().label} aiNote={aiDisclosure().note} />
      </main>
    </div>
  );
}
