# Orchestrator Phase 2 — Cloud backend

Phase 2 activates the existing Supabase foundation for the CreatorOS dashboard.

## Services
- Supabase Auth: email/password sign-up, sign-in, persistent sessions and sign-out.
- Supabase Postgres: a personal workspace is created on first sign-in; existing browser records are merged into the cloud workspace.
- Row Level Security: access is limited to the signed-in workspace owner/member using the Phase 1 policies.
- Supabase Storage: private `orchestrator-assets` bucket; user uploads are namespaced under the authenticated user's UUID and limited to 10 MB.
- Cloud backup: while signed in, local workspace records are upserted to Postgres every seven seconds. The first sign-in merges cloud records into local browser state.

## Required Vercel environment variables
Set these on the CreatorOS Vercel project for Preview and Production:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Use the Supabase publishable/anon key only. Never place a service-role key, database password, Neon URL, or private token in a `NEXT_PUBLIC_` variable.

## Supabase setup
1. Confirm the Phase 1 migration `supabase/migrations/20261215000100_initial.sql` has been applied.
2. Apply `supabase/migrations/20261215000200_phase2_cloud.sql` in the Supabase SQL Editor or with the Supabase CLI.
3. Confirm the private `orchestrator-assets` bucket exists. The Phase 1 migration creates it and its user-folder RLS policies.
4. In Supabase Auth, set the Site URL to the production app URL and add the Vercel preview/production URLs to Redirect URLs.
5. Enable email/password sign-in and configure SMTP before relying on account verification or password resets.

## Current limits
- Cloud backup is enabled only after a user signs in.
- Sync runs on a seven-second interval while the dashboard is open; this is not a background/offline sync worker.
- First sign-in merges existing browser records with cloud records. Later device-to-device conflict resolution and deletion tombstones are not yet implemented.
- Uploads are private but this phase does not scan files for malware or expose public download URLs.
- External provider APIs, Stripe billing, and scheduled automation handlers remain separate future phases.

## Architecture note
The repository also contains an older Neon/Better Auth/Cloudflare Worker implementation. This phase uses the already-configured Supabase project and migration as the active CreatorOS cloud path; do not configure both auth systems for the same browser session.
