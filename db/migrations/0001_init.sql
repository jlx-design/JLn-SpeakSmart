-- JLn SpeakSmart core schema for Neon Postgres.
-- Users live in neon_auth."user" (Managed Better Auth). All app data references it
-- and is deleted with the account. Access control is enforced server-side in
-- src/lib/db (every query is scoped by the signed-in user's id).

create extension if not exists pgcrypto;

create type session_type as enum ('interview', 'presentation');
create type session_status as enum ('draft', 'ready', 'recording', 'processing', 'completed', 'failed');
create type recording_status as enum ('uploading', 'uploaded', 'transcribing', 'transcribed', 'evaluating', 'evaluated', 'failed');
create type user_role as enum ('user', 'admin');

-- Plans: configurable limits. No payment provider is integrated yet.
create table plans (
  id text primary key,
  name text not null,
  description text not null default '',
  monthly_sessions integer,              -- null = unlimited
  max_recording_minutes integer not null,
  storage_mb integer not null,
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into plans (id, name, description, monthly_sessions, max_recording_minutes, storage_mb, features, sort_order) values
  ('free', 'Free', 'Get started with guided practice.', 5, 10, 500,
    '["Interview and presentation practice","Basic AI feedback","Recording history"]', 0),
  ('pro', 'Pro', 'For regular practice and deeper feedback.', 40, 30, 5000,
    '["Detailed category feedback","Progress tracking","Advanced interview questions","Downloadable PDF reports"]', 1),
  ('premium', 'Premium', 'Extended practice and advanced coaching.', 150, 60, 20000,
    '["Higher usage allowances","Extended practice sessions","Advanced AI coaching","Detailed attempt comparisons","Additional storage"]', 2);

create table profiles (
  id uuid primary key references neon_auth."user" (id) on delete cascade,
  full_name text,
  email text,
  background text,
  experience_level text check (experience_level in ('student','graduate','early_career','mid_career','senior','executive')),
  primary_goal text,
  preferred_language text not null default 'en',
  intended_use text check (intended_use in ('interview','presentation','both')),
  role user_role not null default 'user',
  plan_id text not null default 'free' references plans (id),
  onboarded_at timestamptz,
  recording_consent_at timestamptz,
  ai_processing_consent_at timestamptz,
  training_consent boolean not null default false,   -- separate, explicit, never assumed
  retention_days integer not null default 365 check (retention_days between 7 and 3650),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table preparation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  session_type session_type not null,
  title text not null check (char_length(title) between 1 and 200),
  configuration jsonb not null default '{}'::jsonb,
  status session_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index preparation_sessions_user_created_idx on preparation_sessions (user_id, created_at desc);
create index preparation_sessions_user_type_idx on preparation_sessions (user_id, session_type);

create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  session_id uuid references preparation_sessions (id) on delete cascade,
  file_name text not null,
  file_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 20 * 1024 * 1024),
  category text,
  storage_path text not null unique,
  extracted_text text,
  extraction_status text not null default 'pending' check (extraction_status in ('pending','completed','failed')),
  created_at timestamptz not null default now()
);
create index documents_user_idx on documents (user_id, created_at desc);
create index documents_session_idx on documents (session_id);

create table session_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  session_id uuid not null references preparation_sessions (id) on delete cascade,
  position integer not null,
  question text not null,
  rationale text,
  is_follow_up boolean not null default false,
  parent_question_id uuid references session_questions (id) on delete cascade,
  selected boolean not null default true,
  created_at timestamptz not null default now()
);
create index session_questions_session_idx on session_questions (session_id, position);

create table recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  session_id uuid not null references preparation_sessions (id) on delete cascade,
  question_id uuid references session_questions (id) on delete set null,
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  duration numeric(10,2),
  status recording_status not null default 'uploading',
  error_message text,
  created_at timestamptz not null default now()
);
create index recordings_user_idx on recordings (user_id, created_at desc);
create index recordings_session_idx on recordings (session_id);

create table transcripts (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid not null unique references recordings (id) on delete cascade,
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  transcript_text text not null,
  language text,
  segments jsonb,
  created_at timestamptz not null default now()
);
create index transcripts_user_idx on transcripts (user_id);

create table evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  session_id uuid not null references preparation_sessions (id) on delete cascade,
  recording_id uuid references recordings (id) on delete set null,
  session_type session_type not null,
  overall_score integer check (overall_score between 0 and 100),
  category_scores jsonb not null default '[]'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  improvements jsonb not null default '[]'::jsonb,
  detailed_feedback jsonb not null default '{}'::jsonb,
  model text,
  rubric_version text,
  created_at timestamptz not null default now()
);
create index evaluations_user_created_idx on evaluations (user_id, created_at desc);
create index evaluations_session_idx on evaluations (session_id);

create table practice_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  evaluation_id uuid references evaluations (id) on delete cascade,
  task_title text not null,
  description text not null default '',
  category text,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index practice_tasks_user_idx on practice_tasks (user_id, completed, created_at desc);

create table coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references neon_auth."user" (id) on delete cascade,
  evaluation_id uuid references evaluations (id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index coach_messages_user_idx on coach_messages (user_id, created_at);

-- Usage and monitoring (metadata only, never transcript or document content).
create table usage_events (
  id bigint generated always as identity primary key,
  user_id uuid references neon_auth."user" (id) on delete set null,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index usage_events_user_type_idx on usage_events (user_id, event_type, created_at desc);
create index usage_events_created_idx on usage_events (created_at desc);

create table ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references neon_auth."user" (id) on delete set null,
  recording_id uuid references recordings (id) on delete set null,
  job_type text not null check (job_type in ('extraction','question_generation','transcription','evaluation','coach')),
  status text not null default 'running' check (status in ('running','succeeded','failed')),
  model text,
  duration_ms integer,
  error_code text,
  created_at timestamptz not null default now()
);
create index ai_jobs_created_idx on ai_jobs (created_at desc);
create index ai_jobs_status_idx on ai_jobs (status, created_at desc);

-- Simple fixed-window rate limiting for server actions and AI calls.
create table rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

create table platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references neon_auth."user" (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into platform_settings (key, value) values
  ('ai_models', '{"evaluation":"gpt-4o","transcription":"gpt-4o-transcribe","coach":"gpt-4o-mini"}'),
  ('uploads', '{"max_document_mb":20,"max_recording_mb":500}'),
  ('maintenance', '{"enabled":false,"message":""}');

create table admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references neon_auth."user" (id) on delete set null,
  action text not null,
  target_user_id uuid,
  justification text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on profiles for each row execute function touch_updated_at();
create trigger preparation_sessions_touch before update on preparation_sessions for each row execute function touch_updated_at();
