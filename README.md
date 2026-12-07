# JLn SpeakSmart

**Prepare. Practise. Perform.** An AI-powered coaching platform for interview and presentation preparation.

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react, Recharts
- **Database:** Neon Postgres (`@neondatabase/serverless`), schema in `db/migrations`
- **Auth:** Neon Auth (Managed Better Auth), email + password with 6-digit email verification and reset codes
- **File storage:** Neon Object Storage (S3-compatible, private buckets `documents` and `recordings`, short-lived signed URLs)
- **AI:** OpenAI, called only from server code (awaiting `OPENAI_API_KEY`)
- **Hosting:** Netlify (planned)

## Getting started

```bash
cp .env.example .env.local   # fill in the values
npm install
node --env-file=.env.local scripts/migrate.mjs   # apply db/migrations
npm run dev
```

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | server | Neon pooled connection string |
| `NEON_AUTH_BASE_URL` | server | Neon Auth URL for the branch |
| `NEON_AUTH_COOKIE_SECRET` | server | 32+ random characters for session cookies |
| `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | server | Neon Object Storage credential |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical site URL |
| `OPENAI_API_KEY`, `OPENAI_EVAL_MODEL`, `OPENAI_TRANSCRIBE_MODEL` | server | AI transcription and evaluation |

No secret is ever exposed to the browser. Only `NEXT_PUBLIC_SITE_URL` is public.

## Security model

- Every page and server action verifies the session server-side (`src/lib/dal.ts`). `src/proxy.ts` adds an optimistic redirect for app routes.
- Every query on user data is scoped by the signed-in user's id. All app tables reference `neon_auth."user"` with `on delete cascade`.
- Storage keys are prefixed with the owner's id and checked before any signed URL is issued.
- Auth actions and session creation are rate limited (`rate_limits` table).
- Consent for recording, AI processing and (separately) model training is captured at onboarding and editable in Settings.
- Account deletion removes stored files and all database rows.

## Build phases

1. **Phase 1 (this build):** brand, landing and public pages, auth, onboarding, dashboard, coach selection, session setup, profile and settings.
2. Phase 2: document uploads and extraction, interview and presentation workspaces, recording studio.
3. Phase 3: transcription, AI evaluation, performance reports.
4. Phase 4: practice recommendations, history, progress analytics, PDF reports.
5. Phase 5: admin, subscriptions, security and QA.
