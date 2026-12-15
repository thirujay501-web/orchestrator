-- Neon/PostgreSQL foundation for Better Auth and the five Orchestrator SaaS apps.
-- Apply to a NEW Neon database. Do not run against a live database without a reviewed migration plan.
create table if not exists "user" (
  id text primary key, name text not null, email text not null unique,
  email_verified boolean not null default false, image text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists "session" (
  id text primary key, expires_at timestamptz not null, token text not null unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  ip_address text, user_agent text, user_id text not null references "user"(id) on delete cascade
);
create index if not exists session_user_id_idx on "session"(user_id);
create table if not exists "account" (
  id text primary key, account_id text not null, provider_id text not null,
  user_id text not null references "user"(id) on delete cascade,
  access_token text, refresh_token text, id_token text, access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz, scope text, password text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists account_user_id_idx on "account"(user_id);
create table if not exists "verification" (
  id text primary key, identifier text not null, value text not null, expires_at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists verification_identifier_idx on "verification"(identifier);

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  created_by text not null references "user"(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table if not exists organization_members (
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id text not null references "user"(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(), primary key (organization_id, user_id)
);
create index if not exists organization_members_user_idx on organization_members(user_id);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  product_key text not null check (product_key in ('creator','business','factory','wealth','property')),
  plan_key text not null default 'free' check (plan_key in ('free','pro','team','enterprise')),
  status text not null default 'incomplete', stripe_customer_id text, stripe_subscription_id text unique,
  current_period_end timestamptz, cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, product_key)
);
create table if not exists usage_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  product_key text not null check (product_key in ('creator','business','factory','wealth','property')),
  metric_key text not null, quantity bigint not null check (quantity > 0),
  idempotency_key text not null unique, occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists usage_org_metric_time_idx on usage_events(organization_id, metric_key, occurred_at desc);
create table if not exists audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete set null,
  actor_user_id text references "user"(id) on delete set null,
  action text not null, resource_type text not null, resource_id text,
  created_at timestamptz not null default now(), metadata jsonb not null default '{}'::jsonb
);
create index if not exists audit_org_time_idx on audit_events(organization_id, created_at desc);

-- Database access is server-only. Every customer-data query must be scoped by a
-- verified Better Auth user and organization membership. Do not expose DATABASE_URL.
