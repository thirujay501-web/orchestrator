# Shared backend platform

A central API/auth/storage/automation service for every product in this monorepo.

## Stack
- Neon PostgreSQL via the Neon serverless HTTP driver
- Better Auth email/password sessions
- Cloudflare R2 for private user-scoped object storage
- Cloudflare Workers and Cron Triggers for APIs and scheduled jobs
- Drizzle ORM for schema management

## Setup
1. Create a Neon project and database. Add its connection string as DATABASE_URL.
2. Create an R2 bucket named orchestrator-assets, or update wrangler.jsonc.
3. Copy .dev.vars.example to .dev.vars. Set DATABASE_URL, a random BETTER_AUTH_SECRET of at least 32 characters, and BETTER_AUTH_URL.
4. Install dependencies from the repository root with pnpm install.
5. Generate and review database migrations with pnpm --filter @orchestrator/backend db:generate.
6. Apply reviewed migrations with pnpm --filter @orchestrator/backend db:migrate.
7. Start locally with pnpm --filter @orchestrator/backend dev.
8. Set production secrets using Wrangler, configure production origins, then deploy with pnpm --filter @orchestrator/backend deploy.

## API
- GET /health — public health check
- GET/POST /api/auth/* — Better Auth endpoints
- GET /api/me — current signed-in user
- POST /api/files/:product — authenticated upload, maximum 10 MB
- GET /api/files/:product/:key — authenticated private download

Files are namespaced by product and user. Add organization-membership authorization before team-shared assets.

## Automation
A five-minute Cron Trigger claims up to 20 due automation_jobs using row locks. The starter worker only completes noop jobs. Other job types are retried with backoff until explicit handlers are registered; no unconfigured email, billing, publishing or AI integration is represented as completed.

## Production hardening still required
Configure verified email, password reset, OAuth, rate limiting, upload validation/scanning, organization-level authorization, monitoring, backups, webhook signature verification, retention/export/deletion and restore tests. Never expose database or auth secrets in client-side code.


## Investing integrations (read-only sync and research)

- `POST /api/integrations/snaptrade/portal` creates a short-lived SnapTrade Connection Portal URL for Wealthsimple or moomoo using `trade-if-available`.
- `POST /api/integrations/valuedge/connect` starts ValuEdge OAuth 2.1 authorization-code + PKCE for either the `market-data` or `trading` resource. Each resource requires its own consent and encrypted refresh token.
- `POST /api/integrations/valuedge/callback` validates one-time state and exchanges the authorization code; access/refresh tokens are AES-GCM encrypted before Neon persistence.
- `POST /api/integrations/snaptrade/sync` retrieves brokerage authorizations, accounts, per-account balances and positions, then persists a user-scoped snapshot in Neon.
- `GET /api/integrations/snaptrade/snapshot` reads the last persisted snapshot.
- `POST /api/integrations/snaptrade/symbols` searches SnapTrade's canonical symbol universe.
- `POST /api/integrations/snaptrade/orders/preview` obtains a checked buy-order impact. It is restricted to whole-share limit orders, cash investment accounts, settled buying power in the listing currency, and a 10% per-position cap.
- `POST /api/integrations/snaptrade/orders/confirm` submits the checked order only after an explicit user confirmation. Previews expire, are single-use, and uncertain submissions are never retried automatically.
- `GET /api/integrations/snaptrade/orders` reads the app's recent order request/confirmation history.
- `POST /api/integrations/snaptrade/orders/reconcile` compares recent SnapTrade account orders with saved app requests.
- `POST /api/investing/quote` fetches a source-dated ValuEdge quote for a selected listing.
- `POST /api/investing/scan` calls the ValuEdge Market Data MCP and saves a dated, source-aware opportunity research ranking.
- `GET /api/investing/scan/latest` reads the latest saved scan.
- The Wealth Empire integration UI is at `/integrations`.

### Required Worker secrets and rollout

SnapTrade credentials previously configured in Vercel are not automatically available to this Cloudflare Worker. Configure these as Cloudflare Worker secrets/vars, not `NEXT_PUBLIC_*` values:

- `SNAPTRADE_CLIENT_ID`
- `SNAPTRADE_CONSUMER_KEY`
- `SNAPTRADE_ALLOWED_USER_ID` — the authenticated Orchestrator user ID authorized to see the single-owner Personal SnapTrade account. The app shows this ID after sign-in.
- `APP_WEB_URL` — set to `https://orchestrator2.vercel.app` for SnapTrade portal return redirects.
- `ALLOWED_ORIGINS` — include `https://orchestrator2.vercel.app` (plus any approved custom domain).
- `DATABASE_URL` — the Neon Postgres URL used by this Worker; Vercel Supabase environment variables are not inherited by Cloudflare.
- `BETTER_AUTH_URL` — this Worker API's public URL; `NEXT_PUBLIC_API_URL` in Vercel must point to the same Worker URL.
- `VALUEDGE_OAUTH_CLIENT_ID` — public client ID for the registered Orchestrator OAuth client (default is already built in).
- `VALUEDGE_TOKEN_ENCRYPTION_KEY` — required Cloudflare Worker secret: generate with `openssl rand -base64 32`; keep it stable or existing encrypted ValuEdge tokens cannot be decrypted.

The ValuEdge OAuth redirect is registered to `https://orchestrator2.vercel.app/integrations/valuedge/callback`; if the app's canonical domain changes, register the new exact redirect URI with ValuEdge and update the OAuth module before switching domains.

Apply `migrations/0001_paper_bot.sql` (if not already applied) and `migrations/0002_investing_integrations.sql` to the same Neon database used by the Worker, after a backup. Deploy the Worker and the Vercel app from the same branch, then sign in, open `/integrations`, complete each brokerage's hosted login/MFA flow, and run a provider sync. A provider response must succeed before the UI calls the account connected. Account balances and positions can be delayed/cached depending on SnapTrade plan and broker; freshness metadata must be shown.

The integration includes an explicit-confirmation BUY ticket, but it is not an autonomous trading bot. `trade-if-available` requests trade permission but can fall back to read-only. Only whole-share Day limit buys in verified cash investment accounts are enabled; settled buying power must be reported in the security currency, provider order impact must be non-negative, and each order is capped at 10% of account value while preserving at least a 50% settled-cash reserve in the listing currency. The user must review and confirm each single-use preview. Market orders, options, margin, short selling, sells, and automatic scanner-to-order execution are disabled. If provider submission is uncertain, the app refuses retries and tells the user to inspect broker order history. Never treat buying power as settled cash unless SnapTrade reports `basis=settled`; do not combine currencies.

ValuEdge MCP tools are research-only and do not place broker orders. The ChatGPT ValuEdge connector authorization cannot be reused by the Orchestrator deployment. Orchestrator implements separate authorization-code + PKCE grants for `https://valuedge.app/mcp/market-data` and `https://valuedge.app/mcp/trading`, with encrypted access/refresh-token storage and refresh-token rotation. The user must complete both consent screens in the app to enable TSX/US scanning and quotes, and Research Lab backtests respectively. The ValuEdge account's current plan allows up to 8 backtest runs per hour; Orchestrator enforces that cap. The ValuEdge Opportunity Index score is a research ranking, not a recommendation or probability of profit. TSX/US screens use bounded candidate windows and are not exhaustive. Market data may be end-of-day or stale and must retain source dates.

The five-minute Worker cron also attempts one ValuEdge market-data scan at most once per hour on weekdays during the broad 13:00–21:00 UTC North American session window, and saves it for the configured owner. The schedule is intentionally conservative and may not align exactly with daylight-saving changes or exchange holidays. The UI also supports manual scans. If ValuEdge OAuth is not configured for this Orchestrator app, scheduled attempts are recorded as failed rather than fabricating market data.
