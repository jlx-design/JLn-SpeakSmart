import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";
import { connection } from "next/server";
import { aiDisclosure } from "@/lib/ai/disclosure";

export const metadata: Metadata = { title: "Privacy policy" };

export default async function PrivacyPage() {
  await connection(); // reflects the AI provider configured at runtime
  const ai = aiDisclosure();
  return (
    <LegalPage title="Privacy policy" updated="7 December 2026">
      <div>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: your name, email address and password (stored as a secure hash by our authentication provider).</li>
          <li>Profile details you choose to give: background, experience level, goals, preferred language and intended use.</li>
          <li>Preparation materials you upload, such as CVs, job descriptions, outlines, slides and notes, and the text extracted from them.</li>
          <li>Video and audio recordings you make or upload, their transcripts, and the feedback and scores generated from them.</li>
          <li>Basic usage records (for example, that a session was created or an evaluation failed) used to run, secure and improve the service. These records do not contain your transcripts or document content.</li>
        </ul>
      </div>
      <div>
        <h2>How we use it</h2>
        <p>We use your data only to provide the service you ask for: generating practice questions, transcribing recordings, producing feedback, tracking your progress and operating your account.</p>
        <p>
          Recording and AI processing only happen after you give consent in the app. Your materials, recordings and a few still frames from your videos are sent to our AI provider ({ai.label}) through server-side requests to produce your transcripts and feedback. {ai.note}
        </p>
        <p><strong>We never use your uploaded materials or recordings to train AI models ourselves</strong> unless you give separate, explicit consent, which is off by default and can be withdrawn at any time. The AI provider&apos;s own terms, described above, also apply.</p>
      </div>
      <div>
        <h2>Who can see your data</h2>
        <p>
          Only you. Files are kept in private storage and are opened through short-lived signed links. Administrators can see account-level information (such as your email and plan) and aggregate statistics, but cannot view your recordings, documents, transcripts or reports by default.
        </p>
      </div>
      <div>
        <h2>Where it is stored</h2>
        <p>Your data is stored with Neon (database, authentication and file storage) in the European Union (Frankfurt). AI processing is performed by {ai.label}, which may process data outside the European Union.</p>
      </div>
      <div>
        <h2>How long we keep it</h2>
        <p>
          You choose a retention period in Settings. Recordings and documents older than that period are deleted. You can delete individual recordings and documents at any time, or delete your whole account, which removes all of your data.
        </p>
      </div>
      <div>
        <h2>Your rights</h2>
        <p>Depending on where you live, you may have rights to access, correct, export, restrict or delete your personal data, and to object to processing. Contact us to exercise them.</p>
      </div>
      <div>
        <h2>Security</h2>
        <p>We use encrypted connections, private storage, server-side access checks on every request, rate limiting and secret management. API keys are never exposed to your browser.</p>
      </div>
    </LegalPage>
  );
}
