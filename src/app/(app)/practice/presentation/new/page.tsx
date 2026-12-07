import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";
import { PresentationForm } from "./presentation-form";

export const metadata: Metadata = { title: "Set up presentation practice" };

export default async function NewPresentationPage() {
  await requireOnboarded();
  return (
    <>
      <PageHeader title="Set up presentation practice" intro="Describe your presentation. Next you'll upload your outline, slides or notes so feedback checks what you intended to cover." />
      <PresentationForm />
    </>
  );
}
