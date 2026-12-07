import type { Metadata } from "next";
import { requireOnboarded } from "@/lib/dal";
import { PageHeader } from "@/components/app/page-header";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { user, profile } = await requireOnboarded();
  return (
    <>
      <PageHeader title="Your profile" intro="This information helps tailor questions and feedback to you." />
      <ProfileForm profile={profile} email={user.email} />
    </>
  );
}
