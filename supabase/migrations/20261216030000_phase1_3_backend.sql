-- Phase 1–3 backend extension. Reuses workspaces/app_records/automation_jobs.
-- Do not create a second generic records/workspaces system.

alter table public.app_records
  add column if not exists journey_stage smallint
  check (journey_stage between 1 and 11);

create table if not exists public.automation_definitions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  trigger_type text not null default 'manual'
    check (trigger_type in ('manual','schedule','event')),
  trigger_config jsonb not null default '{}'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.oauth_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null,
  account_handle text not null,
  external_account_id text,
  scopes text[] not null default '{}',
  encrypted_access_token text,
  encrypted_refresh_token text,
  expires_at timestamptz,
  status text not null default 'connected'
    check (status in ('connected','expired','revoked','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider, external_account_id)
);

create table if not exists public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  automation_id uuid not null references public.automation_definitions(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  status text not null default 'queued'
    check (status in ('queued','running','succeeded','failed')),
  logs jsonb not null default '[]'::jsonb,
  error_message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists automation_definitions_workspace_idx
  on public.automation_definitions(workspace_id, is_active);
create index if not exists oauth_connections_workspace_idx
  on public.oauth_connections(workspace_id, provider);
create index if not exists automation_runs_workspace_started_idx
  on public.automation_runs(workspace_id, started_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists automation_definitions_touch_updated_at on public.automation_definitions;
create trigger automation_definitions_touch_updated_at
  before update on public.automation_definitions
  for each row execute function public.touch_updated_at();

drop trigger if exists oauth_connections_touch_updated_at on public.oauth_connections;
create trigger oauth_connections_touch_updated_at
  before update on public.oauth_connections
  for each row execute function public.touch_updated_at();

alter table public.automation_definitions enable row level security;
alter table public.oauth_connections enable row level security;
alter table public.automation_runs enable row level security;

drop policy if exists "Workspace members manage automation definitions" on public.automation_definitions;
create policy "Workspace members manage automation definitions"
  on public.automation_definitions for all to authenticated
  using (
    exists (select 1 from public.workspaces w
      where w.id = automation_definitions.workspace_id and w.owner_id = (select auth.uid()))
    or exists (select 1 from public.workspace_members wm
      where wm.workspace_id = automation_definitions.workspace_id
        and wm.user_id = (select auth.uid())
        and wm.role in ('owner','admin','member'))
  )
  with check (
    exists (select 1 from public.workspaces w
      where w.id = automation_definitions.workspace_id and w.owner_id = (select auth.uid()))
    or exists (select 1 from public.workspace_members wm
      where wm.workspace_id = automation_definitions.workspace_id
        and wm.user_id = (select auth.uid())
        and wm.role in ('owner','admin','member'))
  );

-- OAuth token rows are deliberately server-only: no authenticated/anon policies.
-- Service-role code reads/writes encrypted token fields after verifying workspace ownership.

drop policy if exists "Workspace members view automation runs" on public.automation_runs;
create policy "Workspace members view automation runs"
  on public.automation_runs for select to authenticated
  using (
    exists (select 1 from public.workspaces w
      where w.id = automation_runs.workspace_id and w.owner_id = (select auth.uid()))
    or exists (select 1 from public.workspace_members wm
      where wm.workspace_id = automation_runs.workspace_id
        and wm.user_id = (select auth.uid()))
  );

grant select, insert, update, delete on public.automation_definitions to authenticated;
grant select on public.automation_runs to authenticated;
grant all on public.automation_definitions, public.oauth_connections, public.automation_runs to service_role;
