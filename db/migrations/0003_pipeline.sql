-- Phase 2 to 5: recordings with audio and frames, report jobs, workspace data,
-- retention and admin settings.

-- Recordings keep the playback video plus small derived files used for analysis:
-- compact audio for transcription and a handful of still frames for visual cues.
alter table recordings
  add column audio_paths jsonb not null default '[]'::jsonb,
  add column frame_paths jsonb not null default '[]'::jsonb,
  add column source text not null default 'studio' check (source in ('studio', 'upload'));

alter table transcripts
  add column metrics jsonb not null default '{}'::jsonb,
  add column model text;

-- An evaluation row is also the report job: it records its stage so the
-- browser can show progress and retry from the step that failed.
alter table evaluations
  add column status text not null default 'completed'
    check (status in ('queued', 'running', 'completed', 'failed')),
  add column stage text not null default 'completed'
    check (stage in ('transcribing', 'analysing', 'generating_feedback', 'preparing_report', 'completed')),
  add column error_message text,
  add column recording_ids jsonb not null default '[]'::jsonb,
  add column metrics jsonb not null default '{}'::jsonb,
  add column attempts integer not null default 0,
  add column updated_at timestamptz not null default now();
create trigger evaluations_touch before update on evaluations for each row execute function touch_updated_at();

-- Workspace output such as the presentation outline review.
alter table preparation_sessions add column workspace jsonb not null default '{}'::jsonb;

alter table session_questions add column source text not null default 'ai' check (source in ('ai', 'bank', 'user'));

alter table ai_jobs drop constraint ai_jobs_job_type_check;
alter table ai_jobs add constraint ai_jobs_job_type_check
  check (job_type in ('extraction', 'question_generation', 'follow_up', 'outline_analysis', 'transcription', 'evaluation', 'coach'));
alter table ai_jobs add column session_id uuid references preparation_sessions (id) on delete set null;

alter table practice_tasks add column source text not null default 'report' check (source in ('report', 'drill', 'user'));
alter table practice_tasks add column session_type session_type;

-- Model choices now depend on the configured AI provider (see src/lib/ai/client.ts).
-- Admins can override them per provider in Admin > Settings.
delete from platform_settings where key = 'ai_models';
insert into platform_settings (key, value) values ('model_overrides', '{}'::jsonb) on conflict (key) do nothing;

-- Remove invisible characters (such as the "OBJ" object replacement character) pasted into earlier sessions.
update preparation_sessions
  set configuration = regexp_replace(configuration::text, E'[\uFFFC\uFFFD\u200B-\u200D\u2060\uFEFF]', '', 'g')::jsonb,
      title = regexp_replace(title, E'[\uFFFC\uFFFD\u200B-\u200D\u2060\uFEFF]', '', 'g');
