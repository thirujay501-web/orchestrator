-- Realized-profit allocation ledger. No broker trades or bank transfers are executed here.
CREATE TABLE IF NOT EXISTS wealth_profit_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  broker text NOT NULL CHECK (broker IN ('wealthsimple','moomoo')),
  external_event_id text NOT NULL,
  currency text NOT NULL CHECK (currency = 'CAD'),
  realized_net_profit_cents integer NOT NULL CHECK (realized_net_profit_cents > 0),
  tax_reserve_cents integer NOT NULL DEFAULT 0 CHECK (tax_reserve_cents >= 0),
  reinvest_cents integer NOT NULL CHECK (reinvest_cents >= 0),
  bmo_pending_cents integer NOT NULL CHECK (bmo_pending_cents >= 0),
  status text NOT NULL DEFAULT 'pending_bmo_approval'
    CHECK (status IN ('pending_bmo_approval','withdrawal_approved','withdrawal_submitted','withdrawn','cancelled')),
  source text NOT NULL DEFAULT 'manual_broker_report'
    CHECK (source IN ('manual_broker_report','verified_broker_sync')),
  approved_by text REFERENCES "user"(id) ON DELETE SET NULL,
  approved_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, broker, external_event_id),
  CHECK (tax_reserve_cents <= realized_net_profit_cents),
  CHECK (reinvest_cents + bmo_pending_cents + tax_reserve_cents = realized_net_profit_cents)
);
CREATE INDEX IF NOT EXISTS wealth_profit_allocations_org_recent_idx
  ON wealth_profit_allocations (organization_id, created_at DESC);
