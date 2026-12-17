-- Owner-entered operating costs for honest contribution/profit reporting.
create table if not exists public.workspace_financial_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check (entry_type in ('expense','other_revenue')),
  category text not null,
  description text not null,
  amount_cad numeric(14,2) not null check (amount_cad >= 0),
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists workspace_financial_entries_workspace_date_idx
  on public.workspace_financial_entries(workspace_id, occurred_on desc);
alter table public.workspace_financial_entries enable row level security;
drop policy if exists "Owners manage workspace financial entries" on public.workspace_financial_entries;
create policy "Owners manage workspace financial entries"
  on public.workspace_financial_entries for all to authenticated
  using (user_id = auth.uid() and exists (
    select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()
  ))
  with check (user_id = auth.uid() and exists (
    select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()
  ));
grant select, insert, update, delete on public.workspace_financial_entries to authenticated;
grant all on public.workspace_financial_entries to service_role;
