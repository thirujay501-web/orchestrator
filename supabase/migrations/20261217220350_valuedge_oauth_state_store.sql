-- Server-only PKCE state storage for ValuEdge OAuth. Tokens remain encrypted in oauth_connections.
create table if not exists public.valuedge_oauth_states (
  state_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  resource text not null check (resource in ('market-data','trading')),
  code_verifier_ciphertext text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists valuedge_oauth_states_expires_idx
  on public.valuedge_oauth_states(expires_at);
alter table public.valuedge_oauth_states enable row level security;
revoke all on table public.valuedge_oauth_states from anon, authenticated;
grant all on table public.valuedge_oauth_states to service_role;

-- Allow one encrypted ValuEdge credential record per workspace and resource.
create unique index if not exists oauth_connections_provider_external_unique
  on public.oauth_connections(workspace_id, provider, external_account_id)
  where external_account_id is not null;
