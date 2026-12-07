import { AppNav } from "@/components/app/app-nav";
import { getProfile, requireUser } from "@/lib/dal";
import { signOutAction } from "@/app/(auth)/actions";
import { getSettings } from "@/lib/settings";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await getProfile(user);
  const { maintenance } = await getSettings().catch(() => ({ maintenance: { enabled: false, message: "" } }));
  return (
    <div className="min-h-dvh bg-surface">
      <AppNav name={profile.full_name ?? user.name} email={user.email} isAdmin={profile.role === "admin"} signOut={signOutAction} />
      <div className="lg:pl-64">
        {maintenance.enabled && (
          <div role="status" className="bg-amber-100 px-4 py-2.5 text-center text-sm text-amber-900">
            {maintenance.message || "JLn SpeakSmart is undergoing maintenance. New sessions and reports are paused for a short while."}
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
