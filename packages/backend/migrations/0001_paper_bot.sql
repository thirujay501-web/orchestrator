CREATE TABLE IF NOT EXISTS wealth_paper_settings (
 user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT false,
 inputs jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wealth_paper_decisions (
 user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
 run_day date NOT NULL,
 decision jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id, run_day)
);