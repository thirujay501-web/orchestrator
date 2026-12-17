CREATE TABLE IF NOT EXISTS brokerage_sync_snapshots (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider = 'snaptrade'),
  snapshot jsonb NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);

CREATE TABLE IF NOT EXISTS market_scan_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'valuedge_mcp',
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS market_scan_runs_user_created_idx
  ON market_scan_runs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS market_scan_scheduler_state (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  last_attempt_at timestamptz,
  last_status text NOT NULL DEFAULT 'idle',
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS valuedge_backtest_previews (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  config jsonb NOT NULL,
  strategy jsonb NOT NULL,
  preview_fingerprint text NOT NULL,
  request_id uuid NOT NULL UNIQUE,
  preview jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours'
);
CREATE INDEX IF NOT EXISTS valuedge_backtest_previews_user_created_idx
  ON valuedge_backtest_previews(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS valuedge_backtest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  preview_id uuid NOT NULL REFERENCES valuedge_backtest_previews(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL UNIQUE,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS valuedge_backtest_runs_user_created_idx
  ON valuedge_backtest_runs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS snaptrade_order_previews (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  trade_id uuid NOT NULL UNIQUE,
  account_id uuid NOT NULL,
  order_request jsonb NOT NULL,
  impact jsonb NOT NULL,
  status text NOT NULL DEFAULT 'previewed'
    CHECK (status IN ('previewed','submitting','submitted','rejected','submission_uncertain')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  order_result jsonb
);
CREATE INDEX IF NOT EXISTS snaptrade_order_previews_user_created_idx
  ON snaptrade_order_previews(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS valuedge_oauth_states (
  state_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  resource text NOT NULL CHECK (resource IN ('market-data','trading')),
  code_verifier_ciphertext text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS valuedge_oauth_states_expires_idx
  ON valuedge_oauth_states(expires_at);

CREATE TABLE IF NOT EXISTS valuedge_oauth_tokens (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  resource text NOT NULL CHECK (resource IN ('market-data','trading')),
  access_token_ciphertext text NOT NULL,
  refresh_token_ciphertext text,
  expires_at timestamptz NOT NULL,
  scope text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, resource)
);

CREATE TABLE IF NOT EXISTS snaptrade_order_reconciliation_state (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, account_id)
);
