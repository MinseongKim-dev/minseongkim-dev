-- Node v2 phase 1: project collectors
-- Purpose-built tables for data the app collects on its own (GitHub, Vercel,
-- Notion), next to the generic `records` table that holds hand-entered data.
-- The `collect` Edge Function writes with the service role; the app reads
-- (and manages tracked projects) through RLS as the signed-in user.

-- ── Tracked projects ─────────────────────────────────────────────────────────
-- One row per project the user wants on the dashboard. `github_repo` is
-- "owner/name"; `vercel_project` is the Vercel project name or id.
create table if not exists tracked_projects (
  id              uuid        primary key default gen_random_uuid(),
  user_id         uuid        not null references auth.users on delete cascade,
  name            text        not null,
  github_repo     text,
  vercel_project  text,
  is_public       boolean     not null default false,
  archived        boolean     not null default false,
  last_activity_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint tracked_projects_has_source check (github_repo is not null or vercel_project is not null),
  constraint tracked_projects_repo_format check (github_repo is null or github_repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$')
);

create unique index if not exists tracked_projects_user_repo_idx
  on tracked_projects (user_id, lower(github_repo)) where github_repo is not null;

alter table tracked_projects enable row level security;

create policy "users own their tracked projects"
  on tracked_projects for all
  using  (user_id = auth.uid())
  with check (user_id = auth.uid());

create trigger tracked_projects_updated_at
  before update on tracked_projects
  for each row execute function update_updated_at();

-- ── Project events ───────────────────────────────────────────────────────────
-- Commits, pull requests, CI runs and deployments, newest first per project.
-- (project_id, source, kind, external_id) makes collector runs idempotent.
create table if not exists project_events (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users on delete cascade,
  project_id   uuid        not null references tracked_projects on delete cascade,
  source       text        not null check (source in ('github', 'vercel')),
  kind         text        not null check (kind in ('commit', 'pr', 'ci', 'deploy')),
  external_id  text        not null,
  title        text        not null default '',
  url          text,
  status       text,
  occurred_at  timestamptz not null,
  created_at   timestamptz not null default now(),
  unique (project_id, source, kind, external_id)
);

create index if not exists project_events_project_time_idx
  on project_events (project_id, occurred_at desc);

alter table project_events enable row level security;

create policy "users read their project events"
  on project_events for select
  using (user_id = auth.uid());

-- ── Deadlines ────────────────────────────────────────────────────────────────
-- Assignment and exam due dates from Notion, plus dates typed in the app.
create table if not exists deadlines (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users on delete cascade,
  source       text        not null check (source in ('notion', 'manual')),
  external_id  text        not null default gen_random_uuid()::text,
  title        text        not null,
  kind         text        not null default 'other' check (kind in ('assignment', 'exam', 'cert', 'other')),
  due_date     date        not null,
  url          text,
  done         boolean     not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, source, external_id)
);

create index if not exists deadlines_user_due_idx on deadlines (user_id, due_date);

alter table deadlines enable row level security;

create policy "users own their deadlines"
  on deadlines for all
  using  (user_id = auth.uid())
  with check (user_id = auth.uid());

create trigger deadlines_updated_at
  before update on deadlines
  for each row execute function update_updated_at();

-- ── Collector runs ───────────────────────────────────────────────────────────
-- One row per collector per run: the dashboard's "collection status" card and
-- the operations metrics for phase 4 both read from here.
create table if not exists collector_runs (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        references auth.users on delete cascade,
  collector    text        not null check (collector in ('github', 'vercel', 'notion')),
  status       text        not null check (status in ('success', 'error', 'skipped')),
  items        integer     not null default 0,
  error        text,
  started_at   timestamptz not null,
  finished_at  timestamptz not null default now()
);

create index if not exists collector_runs_user_time_idx
  on collector_runs (user_id, started_at desc);

alter table collector_runs enable row level security;

create policy "users read their collector runs"
  on collector_runs for select
  using (user_id = auth.uid());
