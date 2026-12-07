import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  let notice: string | undefined;
  if (sp.verified) notice = "Your email is verified. Log in to continue.";
  if (sp.reset) notice = "Your password has been reset. Log in with your new password.";
  return <LoginForm notice={notice} defaultEmail={sp.email} next={sp.next} />;
}
