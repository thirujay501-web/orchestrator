-- Safe, additive production hardening. No data is deleted or rewritten.
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Users read own workspace entitlements" on public.workspace_entitlements;
create policy "Users read own workspace entitlements" on public.workspace_entitlements
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Owners manage workspace financial entries" on public.workspace_financial_entries;
create policy "Owners manage workspace financial entries" on public.workspace_financial_entries
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.workspaces w
      where w.id = workspace_financial_entries.workspace_id
        and w.owner_id = (select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.workspaces w
      where w.id = workspace_financial_entries.workspace_id
        and w.owner_id = (select auth.uid()))
  );

drop policy if exists "owners delete workspace" on public.workspaces;
create policy "owners delete workspace" on public.workspaces
  for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "owners update workspace" on public.workspaces;
create policy "owners update workspace" on public.workspaces
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "users create own workspace" on public.workspaces;
create policy "users create own workspace" on public.workspaces
  for insert to authenticated with check (owner_id = (select auth.uid()));

create index if not exists automation_runs_automation_id_idx
  on public.automation_runs (automation_id);
create index if not exists workspace_entitlements_source_subscription_id_idx
  on public.workspace_entitlements (source_subscription_id);
create index if not exists workspace_financial_entries_user_id_idx
  on public.workspace_financial_entries (user_id);
create index if not exists workspace_memory_created_by_idx
  on public.workspace_memory (created_by);

-- stripe_webhook_events intentionally has RLS enabled and no client policies:
-- it is a server-only idempotency ledger accessed with the service-role key.
