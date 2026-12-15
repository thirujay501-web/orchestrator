-- Orchestrator shared Supabase foundation.
-- All user-owned rows are protected by Row Level Security.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.app_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  app_key text not null check (app_key in ('creator','business','factory','wealth','property')),
  record_type text not null,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.automation_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  app_key text not null check (app_key in ('creator','business','factory','wealth','property')),
  job_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','processing','completed','failed','cancelled')),
  run_at timestamptz not null default now(),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  last_error text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists app_records_workspace_app_idx on public.app_records(workspace_id, app_key, created_at desc);
create index if not exists automation_jobs_due_idx on public.automation_jobs(status, run_at);
create index if not exists workspace_members_user_idx on public.workspace_members(user_id);

-- A workspace is visible to its owner or a member.
create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from public.workspaces w where w.id = target_workspace and w.owner_id = auth.uid()
  union all
  select 1 from public.workspace_members wm where wm.workspace_id = target_workspace and wm.user_id = auth.uid()
); $$;
revoke all on function public.is_workspace_member(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.app_records enable row level security;
alter table public.automation_jobs enable row level security;

create policy "profiles select own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "workspace members can read workspace" on public.workspaces for select to authenticated using (public.is_workspace_member(id));
create policy "users create own workspace" on public.workspaces for insert to authenticated with check (owner_id = auth.uid());
create policy "owners update workspace" on public.workspaces for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete workspace" on public.workspaces for delete to authenticated using (owner_id = auth.uid());

create policy "members read membership" on public.workspace_members for select to authenticated using (user_id = auth.uid() or public.is_workspace_member(workspace_id));
create policy "workspace owners manage membership" on public.workspace_members for all to authenticated using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())) with check (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()));

create policy "workspace members read app records" on public.app_records for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "workspace members create app records" on public.app_records for insert to authenticated with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());
create policy "workspace members update app records" on public.app_records for update to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "workspace members delete app records" on public.app_records for delete to authenticated using (public.is_workspace_member(workspace_id));

create policy "workspace members read jobs" on public.automation_jobs for select to authenticated using (public.is_workspace_member(workspace_id));
create policy "workspace members enqueue jobs" on public.automation_jobs for insert to authenticated with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());
create policy "workspace members cancel queued jobs" on public.automation_jobs for update to authenticated using (public.is_workspace_member(workspace_id) and status = 'queued') with check (public.is_workspace_member(workspace_id));

-- Private storage bucket. Files are isolated by first folder = authenticated user UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('orchestrator-assets', 'orchestrator-assets', false, 10485760, null)
on conflict (id) do update set public = false, file_size_limit = 10485760;

create policy "users read own assets" on storage.objects for select to authenticated
using (bucket_id = 'orchestrator-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own assets" on storage.objects for insert to authenticated
with check (bucket_id = 'orchestrator-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own assets" on storage.objects for update to authenticated
using (bucket_id = 'orchestrator-assets' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'orchestrator-assets' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own assets" on storage.objects for delete to authenticated
using (bucket_id = 'orchestrator-assets' and (storage.foldername(name))[1] = auth.uid()::text);
