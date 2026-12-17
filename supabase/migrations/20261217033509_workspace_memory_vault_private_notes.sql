create table if not exists public.workspace_memory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  content text not null check (char_length(content) between 1 and 12000),
  memory_type text not null default 'note' check (memory_type in ('note','decision','preference','project','process','customer','idea')),
  tags text[] not null default '{}',
  importance smallint not null default 3 check (importance between 1 and 5),
  is_pinned boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspace_memory_owner_updated_idx
  on public.workspace_memory (workspace_id, created_by, updated_at desc)
  where archived_at is null;
create index if not exists workspace_memory_tags_idx
  on public.workspace_memory using gin (tags);

alter table public.workspace_memory enable row level security;
drop policy if exists "Workspace owners manage their private memory" on public.workspace_memory;
create policy "Workspace owners manage their private memory"
  on public.workspace_memory
  for all
  to authenticated
  using (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_memory.workspace_id
        and w.owner_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_memory.workspace_id
        and w.owner_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.workspace_memory to authenticated;
grant all on public.workspace_memory to service_role;