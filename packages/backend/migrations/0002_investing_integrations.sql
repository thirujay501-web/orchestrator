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
