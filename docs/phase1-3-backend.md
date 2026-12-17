# Orchestrator Phase 1–3 backend

This change extends the existing workspace backend. It deliberately reuses `public.workspaces` and `public.app_records`; it does not create parallel `records` or `workspaces` tables.

## Included

- Next.js 16 magic-link callback at `/auth/callback`, using Supabase PKCE cookies.
- Next.js 16 `proxy.ts` session refresh.
- Authenticated, bounded, idempotent record sync at `POST /api/sync`.
- Sanitized OAuth connection metadata at `GET /api/connections`; token columns are not readable by browser roles.
- AES-256-GCM token helper at `lib/crypto.ts`.
- Inngest endpoint at `/api/inngest` with durable run history.
- Supported event automation actions: `set_record_status` and `log`.

## Required server environment

Set these in the Vercel project for the Creator OS app. Never use a `NEXT_PUBLIC_` prefix for the server-only values.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; required by the Inngest worker.
- `TOKEN_ENCRYPTION_KEY` — 32-byte hexadecimal key; generate with `openssl rand -hex 32`.
- `INNGEST_EVENT_KEY`
- `INNGEST_SIGNING_KEY`

The repository `.env.example` documents these names without containing secrets.

## Supabase Auth redirect

Add the deployed Creator OS origin plus `/auth/callback` to Supabase Authentication → URL Configuration → Redirect URLs. The exact preview and production origins must match the Vercel URLs in use.

## Automation event shape

Create an active row in `public.automation_definitions` with `trigger_type = 'event'`, `trigger_config = {"event":"record.created"}`, and a `steps` array. The event worker supports:

```json
[
  {"action":"set_record_status","status":"In progress"},
  {"action":"log","message":"New workspace record received"}
]
```

Other step types intentionally fail rather than pretending to execute. Scheduled triggers, external webhooks, and provider OAuth authorization flows are not enabled by this starter implementation.

## Deployment and verification

- The additive database migration is applied to the linked Supabase project.
- The source changes are isolated on `feat/phase1-3-supabase-inngest`.
- No Vercel production deployment, PR merge, paid service upgrade, or social-provider connection was performed.
- Before enabling the worker, configure the required Vercel server environment values and register the Inngest app endpoint.


## Internal-first storage and offline recovery

The Creator OS workspace now writes to a device-local IndexedDB database first, with a legacy localStorage snapshot retained for migration and recovery. Adds, edits, and deletes are written to a durable local outbox. When the user is signed in and connectivity returns, the app replays queued changes to `POST /api/sync`; retries are automatic on reconnect, tab focus, and a periodic foreground check. The sync route supports idempotent upserts and workspace-scoped deletes, and only newly created records trigger record-created automations.

This internal mode keeps the current browser usable during a Supabase outage. It is **not** a replacement for a remote backup: IndexedDB belongs to one browser profile/device and can be lost if the user clears site data or loses the device. Keep cloud backup enabled when possible and export important data before device resets. No second hosted database or new paid service has been provisioned.
