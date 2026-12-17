create table if not exists public.workspace_subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  plan_key text not null check (plan_key in ('creator','business','factory','wealth','property')),
  status text not null check (status in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_event_created bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workspace_subscriptions_user_status_idx
  on public.workspace_subscriptions (user_id, status, updated_at desc);
create index if not exists workspace_subscriptions_workspace_status_idx
  on public.workspace_subscriptions (workspace_id, status, updated_at desc);

alter table public.workspace_subscriptions enable row level security;

drop policy if exists "Users can read their own workspace subscriptions" on public.workspace_subscriptions;
create policy "Users can read their own workspace subscriptions"
  on public.workspace_subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.workspace_subscriptions to authenticated;
grant all on public.workspace_subscriptions to service_role;
