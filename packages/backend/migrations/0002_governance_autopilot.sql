-- Governance-first autonomy control plane.
-- Additive only: preserves existing application tables and data.
CREATE TABLE IF NOT EXISTS agent_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  agent_key text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  autonomy_level text NOT NULL DEFAULT 'recommend_only'
    CHECK (autonomy_level IN ('disabled','recommend_only','execute_approved','bounded_autonomy')),
  allowed_actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  denied_actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  max_daily_spend_cents integer NOT NULL DEFAULT 0 CHECK (max_daily_spend_cents >= 0),
  max_monthly_spend_cents integer NOT NULL DEFAULT 0 CHECK (max_monthly_spend_cents >= 0),
  require_approval_for_external_write boolean NOT NULL DEFAULT true,
  updated_by text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, agent_key)
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  requested_by_agent text NOT NULL,
  action_type text NOT NULL,
  summary text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  risk_level text NOT NULL DEFAULT 'medium'
    CHECK (risk_level IN ('low','medium','high','critical')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','expired','cancelled','executed','execution_failed')),
  idempotency_key text NOT NULL UNIQUE,
  expires_at timestamptz,
  decided_by text REFERENCES "user"(id) ON DELETE SET NULL,
  decided_at timestamptz,
  decision_note text,
  executed_at timestamptz,
  execution_result jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS approval_queue_idx
  ON approval_requests (organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  agent_key text NOT NULL,
  trigger_type text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed','cancelled','needs_approval')),
  objective text NOT NULL,
  input_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_summary jsonb,
  error_code text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_runs_org_recent_idx
  ON agent_runs (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS governance_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_type text NOT NULL CHECK (actor_type IN ('user','agent','system','integration')),
  actor_id text,
  event_type text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  outcome text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS governance_audit_org_recent_idx
  ON governance_audit_events (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sales_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'manual',
  external_id text,
  company_name text NOT NULL,
  contact_name text,
  business_email text,
  website text,
  country_code text,
  qualification_status text NOT NULL DEFAULT 'unreviewed'
    CHECK (qualification_status IN ('unreviewed','qualified','disqualified','customer','do_not_contact')),
  fit_score integer CHECK (fit_score BETWEEN 0 AND 100),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  consent_basis text,
  last_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, source, external_id)
);
CREATE INDEX IF NOT EXISTS sales_prospects_pipeline_idx
  ON sales_prospects (organization_id, qualification_status, created_at DESC);

CREATE TABLE IF NOT EXISTS sales_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  prospect_id uuid REFERENCES sales_prospects(id) ON DELETE SET NULL,
  activity_type text NOT NULL
    CHECK (activity_type IN ('research','qualification','draft_created','approval_requested','sent','reply_received','meeting_booked','converted','opted_out')),
  status text NOT NULL DEFAULT 'recorded',
  subject text,
  content text,
  provider_message_id text,
  idempotency_key text UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sales_activities_org_recent_idx
  ON sales_activities (organization_id, occurred_at DESC);

-- No trading execution is enabled by this migration. Financial agents default to disabled.
-- Trading limits must be enforced by a separately reviewed broker adapter, not by UI settings.
