create table if not exists public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 1 and 200),
  contact_name text check (contact_name is null or char_length(contact_name) <= 200),
  email text check (email is null or char_length(email) <= 320),
  website text check (website is null or char_length(website) <= 500),
  source text not null default 'manual' check (char_length(source) <= 120),
  stage text not null default 'new' check (stage in ('new','qualified','proposal','won','lost')),
  consent_basis text not null default 'unknown' check (consent_basis in ('unknown','express','implied_business','existing_relationship','inquiry_response','not_applicable')),
  consent_evidence text check (consent_evidence is null or char_length(consent_evidence) <= 2000),
  consent_recorded_at timestamptz,
  unsubscribed_at timestamptz,
  next_action text check (next_action is null or char_length(next_action) <= 500),
  next_action_at timestamptz,
  estimated_value_cad numeric(12,2) check (estimated_value_cad is null or estimated_value_cad >= 0),
  notes text check (notes is null or char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists crm_leads_workspace_created_idx
  on public.crm_leads (workspace_id, created_at desc);
create index if not exists crm_leads_owner_stage_idx
  on public.crm_leads (created_by, stage, created_at desc);

alter table public.crm_leads enable row level security;

drop policy if exists "Users can manage their own CRM leads" on public.crm_leads;
create policy "Users can manage their own CRM leads"
  on public.crm_leads
  for all
  to authenticated
  using (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = crm_leads.workspace_id and w.owner_id = (select auth.uid())
    )
  )
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = crm_leads.workspace_id and w.owner_id = (select auth.uid())
    )
  );

grant all on public.crm_leads to authenticated;
grant all on public.crm_leads to service_role;
