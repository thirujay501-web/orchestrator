-- Orchestrator autonomous operating system foundation.
-- Apply only after 0001_initial.sql. All customer data is organization-scoped.
-- OAuth tokens and provider secrets must live in encrypted secret storage, never here.

CREATE TABLE IF NOT EXISTS crm_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  owner_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  company text,
  email text,
  phone text,
  source text NOT NULL DEFAULT 'manual',
  lifecycle_stage text NOT NULL DEFAULT 'lead'
    CHECK (lifecycle_stage IN ('lead','qualified','customer','inactive','suppressed')),
  consent_status text NOT NULL DEFAULT 'unknown'
    CHECK (consent_status IN ('unknown','consented','legitimate_interest_reviewed','opted_out')),
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_contacts_org_created_idx ON crm_contacts(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS crm_contacts_org_stage_idx ON crm_contacts(organization_id, lifecycle_stage);
CREATE UNIQUE INDEX IF NOT EXISTS crm_contacts_org_email_unique
  ON crm_contacts(organization_id, lower(email)) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS crm_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES crm_contacts(id) ON DELETE SET NULL,
  product_key text NOT NULL CHECK (product_key IN ('creator','business','factory','wealth','property')),
  title text NOT NULL,
  stage text NOT NULL DEFAULT 'new'
    CHECK (stage IN ('new','qualified','proposal','negotiation','won','lost')),
  estimated_value_cents bigint CHECK (estimated_value_cents IS NULL OR estimated_value_cents >= 0),
  currency char(3) NOT NULL DEFAULT 'CAD',
  expected_close_at timestamptz,
  next_action_at timestamptz,
  source text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS crm_opportunities_org_stage_idx ON crm_opportunities(organization_id, stage, updated_at DESC);
CREATE INDEX IF NOT EXISTS crm_opportunities_next_action_idx ON crm_opportunities(organization_id, next_action_at)
  WHERE next_action_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_key text NOT NULL CHECK (product_key IN ('creator','business','factory','wealth','property')),
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL,
  definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  autonomy_level text NOT NULL DEFAULT 'draft_only'
    CHECK (autonomy_level IN ('draft_only','approval_required','allowlisted_actions')),
  created_by text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS automation_workflows_org_enabled_idx
  ON automation_workflows(organization_id, enabled, product_key);

CREATE TABLE IF NOT EXISTS automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_id uuid REFERENCES automation_workflows(id) ON DELETE SET NULL,
  job_id uuid REFERENCES automation_jobs(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed','cancelled','awaiting_approval')),
  trigger_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  result_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS automation_runs_org_created_idx ON automation_runs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS automation_runs_status_idx ON automation_runs(status, created_at);

CREATE TABLE IF NOT EXISTS approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  run_id uuid REFERENCES automation_runs(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  action_summary text NOT NULL,
  action_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  risk_level text NOT NULL DEFAULT 'medium'
    CHECK (risk_level IN ('low','medium','high','critical')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','expired','executed','execution_failed','cancelled')),
  requested_by text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_by text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  executed_at timestamptz,
  execution_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS approval_requests_org_status_idx
  ON approval_requests(organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  product_key text,
  event_type text NOT NULL,
  entity_type text,
  entity_id text,
  outcome text NOT NULL DEFAULT 'info'
    CHECK (outcome IN ('info','success','warning','error')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_events_org_time_idx ON activity_events(organization_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  provider_key text NOT NULL,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'not_connected'
    CHECK (status IN ('not_connected','pending','connected','degraded','revoked','error')),
  granted_scopes text[] NOT NULL DEFAULT ARRAY[]::text[],
  secret_reference text,
  last_verified_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, provider_key)
);
CREATE INDEX IF NOT EXISTS integration_connections_org_status_idx
  ON integration_connections(organization_id, status);

CREATE TABLE IF NOT EXISTS outbound_suppressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  reason text NOT NULL DEFAULT 'unsubscribe',
  source text NOT NULL DEFAULT 'user_request',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS outbound_suppressions_org_email_unique
  ON outbound_suppressions(organization_id, lower(email));

-- Do not add public policies or expose these tables directly to browsers.
-- Every API query must authenticate the session and verify organization membership.
-- Outbound sending, publishing, spend, billing changes, financial activity and
-- destructive actions require a valid approval_request or a narrow owner allowlist.
