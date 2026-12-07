import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms and conditions" updated="7 December 2026">
      <div>
        <h2>The service</h2>
        <p>JLn SpeakSmart provides AI-assisted practice and feedback for interviews and presentations. It is a coaching tool and does not guarantee any interview outcome, job offer or presentation result.</p>
      </div>
      <div>
        <h2>About AI feedback and scores</h2>
        <ul>
          <li>Scores are coaching estimates based on explicit criteria. They are not objective measures of employability, competence or presentation success.</li>
          <li>AI feedback can be wrong. Use your own judgement and, where it matters, seek feedback from people you trust.</li>
          <li>Suggested example answers are illustrations. Only describe experience, qualifications and achievements that are genuinely yours.</li>
        </ul>
      </div>
      <div>
        <h2>Your account</h2>
        <p>You must provide accurate information, keep your password secure and be at least 16 years old. You are responsible for activity on your account.</p>
      </div>
      <div>
        <h2>Your content</h2>
        <p>
          You keep ownership of everything you upload or record. You give us permission to store and process it only to provide the service to you. You must have the right to upload the materials you share, and you must not record other people without their permission.
        </p>
      </div>
      <div>
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not upload unlawful, harmful or infringing material.</li>
          <li>Do not attempt to access other users&apos; data or interfere with the service.</li>
          <li>Do not use automated means to overload the service or circumvent usage limits.</li>
        </ul>
      </div>
      <div>
        <h2>Plans and payment</h2>
        <p>All accounts are currently on the Free plan. Paid plans are not yet on sale; terms for them will be published before they launch.</p>
      </div>
      <div>
        <h2>Ending your account</h2>
        <p>You can delete your account at any time from Settings. We may suspend accounts that breach these terms.</p>
      </div>
      <div>
        <h2>Liability</h2>
        <p>The service is provided as is. To the extent permitted by law, we are not liable for indirect losses or for decisions made based on AI feedback.</p>
      </div>
    </LegalPage>
  );
}
