import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";
import { InterviewForm } from "./interview-form";

export const metadata: Metadata = { title: "Set up interview practice" };

export default async function NewInterviewPage() {
  const { profile } = await requireOnboarded();
  return (
    <>
      <PageHeader title="Set up interview practice" intro="Tell us about the role. Next you'll add your CV and the job description so questions reflect your real materials." />
      <InterviewForm defaultLevel={profile.experience_level ?? ""} />
    </>
  );
}
