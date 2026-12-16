# Orchestrator Phase 3 — Automation, AI workflows and multi-device sync

## Included
- Authenticated AI assistant endpoint using OpenAI Responses API.
- Authenticated API to enqueue and list workspace jobs.
- Protected server-side worker claims due jobs, runs `ai_task` jobs, stores results and retries failures with backoff.
- GitHub Actions polls the worker every five minutes and supports manual dispatch.
- Supabase Realtime publication for app records and a deletion timestamp for future cross-device tombstone support.

## Vercel environment variables
- `NEXT_PUBLIC_SUPABASE_URL` — existing public project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — existing publishable key.
- `SUPABASE_SERVICE_ROLE_KEY` — secret service-role key, server-only.
- `OPENAI_API_KEY` — OpenAI Platform secret, server-only.
- `OPENAI_MODEL` — optional; defaults to `gpt-4.1-mini`.
- `CRON_SECRET` — strong random secret for the job runner.

## GitHub Actions repository secrets
- `ORCHESTRATOR_APP_URL` — production origin, e.g. `https://orchestrator2.vercel.app`.
- `ORCHESTRATOR_CRON_SECRET` — same value as Vercel's `CRON_SECRET`.

Generate a strong secret locally with `openssl rand -hex 32`. Never paste it into chat or commit it.

## Database
Apply Phase 1, Phase 2 and then `supabase/migrations/20261215000300_phase3_automation_sync.sql` in order. Enable Realtime for `public.app_records` if needed.

## API
- `POST /api/assistant` with Supabase access token and JSON `{ "messages": [{ "role": "user", "content": "..." }] }`.
- `POST /api/jobs` with Supabase access token and JSON `{ "app_key": "creator", "job_type": "ai_task", "payload": { "prompt": "..." } }`. Optional `run_at` is an ISO timestamp.
- `GET /api/jobs` lists the latest 50 visible jobs.
- `POST /api/cron/jobs` is for the worker and requires `Authorization: Bearer CRON_SECRET`.

## Limitations
Only `ai_task` jobs execute; arbitrary code and outbound HTTP execution are not supported. GitHub Actions schedules are best-effort and may be delayed. AI requests incur separate OpenAI API charges. This adds realtime database publication but a client-side realtime merge/tombstone listener remains a follow-up.
