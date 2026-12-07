import { AppNav } from "@/components/app/app-nav";
import { getProfile, requireUser } from "@/lib/dal";
import { signOutAction } from "@/app/(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await getProfile(user);
  return (
    <div className="min-h-dvh bg-surface">
      <AppNav name={profile.full_name ?? user.name} email={user.email} isAdmin={profile.role === "admin"} signOut={signOutAction} />
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
