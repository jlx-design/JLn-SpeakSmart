# JLn SpeakSmart

**Prepare. Practise. Perform.** An AI-powered coaching platform for interview and presentation preparation.

## Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react, Recharts
- **Database:** Neon Postgres (`@neondatabase/serverless`), schema in `db/migrations`
- **Auth:** Neon Auth (Managed Better Auth), email + password with 6-digit email verification and reset codes
- **File storage:** Neon Object Storage (S3-compatible, private buckets `documents` and `recordings`, short-lived signed URLs)
- **AI:** Google Gemini (free tier), OpenAI or Groq through their OpenAI-compatible APIs, called only from server code. The provider is chosen by which key is set.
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
| `GEMINI_API_KEY` or `OPENAI_API_KEY` or `GROQ_API_KEY` | server | AI transcription, questions, evaluation and coach. Optional `AI_PROVIDER`, `TRANSCRIBE_PROVIDER` |
| `CRON_SECRET` | server | Protects the daily retention clean-up at `/api/cron/retention` |

No secret is ever exposed to the browser. Only `NEXT_PUBLIC_SITE_URL` is public.

## Security model

- Every page and server action verifies the session server-side (`src/lib/dal.ts`). `src/proxy.ts` adds an optimistic redirect for app routes.
- Every query on user data is scoped by the signed-in user's id. All app tables reference `neon_auth."user"` with `on delete cascade`.
- Storage keys are prefixed with the owner's id and checked before any signed URL is issued.
- Auth actions and session creation are rate limited (`rate_limits` table).
- Consent for recording, AI processing and (separately) model training is captured at onboarding and editable in Settings.
- Account deletion removes stored files and all database rows.

## How it works

- **Uploads** go straight from the browser to private Neon Object Storage through short-lived presigned URLs (Vercel's 4.5 MB request limit never applies). The server then checks the size and file signature and extracts text (unpdf, mammoth, PPTX slide XML).
- **Recording studio** records video with MediaRecorder and, alongside it, captures microphone audio as 16 kHz mono PCM. Audio is uploaded as WAV parts of up to five minutes, plus a few JPEG frames, so any AI provider can transcribe it and video cues use only sampled frames. Uploaded videos are decoded in the browser the same way.
- **Reports** are evaluation rows that double as jobs (`status`, `stage`). `POST /api/sessions/:id/reports` creates one and runs the pipeline with `after()`: transcribe, measure pace, fillers and pauses, generate rubric feedback as strict JSON, then save. The browser polls the stage and can retry; finished transcripts are reused. Overall scores are computed by the app as the mean of assessed categories, and categories without evidence are marked not assessed.
- **Admin** sees counts and metadata only (users, plans, AI job timings and error codes, audit log). Every admin change is recorded with a reason.
- **Retention**: a daily Vercel Cron deletes recordings and documents older than each user's chosen period, plus abandoned uploads.

## Build phases

All five phases are implemented: brand and public site, auth and onboarding, dashboard, document centre, interview and presentation workspaces, recording studio, AI transcription and evaluation, reports with PDF export, practice plan, AI coach, history, progress analytics, attempt comparison, admin (users, plans, AI monitoring, settings, audit log), maintenance mode, consent checks, data export and retention.

Payments are not integrated. Paid plans are shown as "Coming soon" and can only be assigned by an admin.
