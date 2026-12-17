-- Workspace product entitlements derived from verified Stripe subscription state.
create table if not exists public.workspace_entitlements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_key text not null check (app_key in ('creator','business','factory','wealth','property')),
  source_subscription_id text not null references public.workspace_subscriptions(stripe_subscription_id) on delete cascade,
  status text not null check (status in ('active','inactive')),
  updated_at timestamptz not null default now(),
  unique (workspace_id, app_key, source_subscription_id)
);
create index if not exists workspace_entitlements_user_app_idx
  on public.workspace_entitlements(user_id, app_key, status);
alter table public.workspace_entitlements enable row level security;
drop policy if exists "Users read own workspace entitlements" on public.workspace_entitlements;
create policy "Users read own workspace entitlements"
  on public.workspace_entitlements for select to authenticated
  using (user_id = auth.uid());
grant select on public.workspace_entitlements to authenticated;
grant all on public.workspace_entitlements to service_role;
