-- Core multi-tenant SaaS foundation for Supabase/Postgres.
-- Apply only after reviewing against your existing project schemas.
create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_key text not null check (product_key in ('creator','business','factory','wealth','property')),
  plan_key text not null check (plan_key in ('free','pro','team','enterprise')),
  status text not null default 'incomplete',
  stripe_customer_id text,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,product_key)
);

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_key text not null check (product_key in ('creator','business','factory','wealth','property')),
  metric_key text not null,
  quantity bigint not null check (quantity > 0),
  idempotency_key text not null unique,
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists (select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid()) $$;

create or replace function public.is_org_admin(target_org uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists (select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid() and m.role in ('owner','admin')) $$;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.usage_events enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists org_member_read on public.organizations;
create policy org_member_read on public.organizations for select using (public.is_org_member(id));
drop policy if exists org_admin_update on public.organizations;
create policy org_admin_update on public.organizations for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));

drop policy if exists membership_read on public.organization_members;
create policy membership_read on public.organization_members for select using (public.is_org_member(organization_id));
drop policy if exists membership_admin_manage on public.organization_members;
create policy membership_admin_manage on public.organization_members for all using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));

drop policy if exists subscription_member_read on public.subscriptions;
create policy subscription_member_read on public.subscriptions for select using (public.is_org_member(organization_id));
-- Subscription writes are intentionally reserved for trusted server-side webhook/service-role code.

drop policy if exists usage_member_read on public.usage_events;
create policy usage_member_read on public.usage_events for select using (public.is_org_member(organization_id));
-- Usage writes should go through a server-side metering endpoint with idempotency keys.

drop policy if exists audit_admin_read on public.audit_events;
create policy audit_admin_read on public.audit_events for select using (organization_id is not null and public.is_org_admin(organization_id));
-- Audit writes are server-side only. Do not grant client inserts or updates.

create index if not exists org_members_user_idx on public.organization_members(user_id);
create index if not exists subscriptions_org_product_idx on public.subscriptions(organization_id,product_key);
create index if not exists usage_org_metric_time_idx on public.usage_events(organization_id,metric_key,occurred_at desc);
create index if not exists audit_org_time_idx on public.audit_events(organization_id,created_at desc);
