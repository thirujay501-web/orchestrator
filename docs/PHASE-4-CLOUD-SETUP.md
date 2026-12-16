# Orchestrator cloud setup (free-first)

The feature branch now contains:
- Supabase email/password sign-in.
- A private Supabase workspace and private Storage bucket.
- Browser-to-cloud record sync, soft deletes and Realtime updates.
- A Cloudflare Workers AI assistant using the free Workers AI allocation only.
- No paid AI provider fallback and no automatic paid-plan upgrade.

## 1. Apply the Supabase migrations

The project URL and publishable key are already present in the Vercel project environment variables. Apply these SQL files to the Supabase project in order:

1. `supabase/migrations/20261215000100_initial.sql`
2. `supabase/migrations/20261215000300_phase3_automation_sync.sql`

The first migration creates the RLS-protected workspace tables and private `orchestrator-assets` Storage bucket. The second adds soft-delete support and enables Realtime for `app_records`.

In Supabase Auth settings, enable Email provider and set the Site URL to `https://orchestrator2.vercel.app`. Add the Vercel app and preview domains to the allowed redirect URLs. If email confirmation is enabled, a new user must confirm their email before signing in.

## 2. Configure and deploy the Cloudflare Worker

The Worker config includes the AI binding for `@cf/zai-org/glm-4.7-flash`. Keep the Cloudflare account on Workers Free. The free allocation is 10,000 Neurons per day; when the allowance is exhausted, requests fail until the daily reset. Do not upgrade the account or enable paid AI Gateway billing.

The Worker also retains the shared backend's Neon/Better Auth and R2 routes. Add runtime secrets in Cloudflare (Worker > Settings > Variables and Secrets):

- `DATABASE_URL` — the rotated Neon connection string.
- `BETTER_AUTH_SECRET` — a newly generated random secret, at least 32 characters.
- `BETTER_AUTH_URL` — the deployed Worker URL.
- `SUPABASE_URL` — the Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY` — the Supabase publishable key.

Do not put any of these values in source code or commit them. The Supabase publishable key is also configured in Vercel for the browser client; the database connection string and Better Auth secret must remain server-side.

For GitHub Actions deployment, add repository Actions secrets:
- `CLOUDFLARE_API_TOKEN` with permission to deploy Workers and manage the configured R2 binding.
- `CLOUDFLARE_ACCOUNT_ID`.

Then run the **Deploy shared backend** workflow manually from this branch. The cron trigger is intentionally disabled until the Neon secret is present and real automation handlers are configured; the dashboard must not imply that manual workflow plans are running in the background.

## 3. Connect the Worker to Vercel

After deployment, copy the exact Worker `.workers.dev` URL into the Vercel project as `ORCHESTRATOR_BACKEND_URL` for Preview and Production. Do not add a trailing path; the app calls `/api/ai` on that base URL.

Redeploy the preview after setting the variable. The AI panel requires a signed-in Supabase session and forwards its bearer token to the Worker, which verifies it with Supabase before invoking Workers AI.

## 4. Verify before production

- Create a test account and sign in.
- Add a record, refresh, and confirm it remains.
- Sign in from another browser/device and confirm records sync.
- Upload a small test file and confirm it appears in the private bucket.
- Test AI with a short prompt and confirm the Worker returns a response.
- Confirm an unauthenticated AI request returns 401.
- Confirm no paid provider, AI Gateway, or Workers Paid plan is configured.

Do not promote the preview to Production until these checks pass. The dashboard currently keeps integrations that have no provider OAuth/API authorization clearly marked as trackers or not connected.
