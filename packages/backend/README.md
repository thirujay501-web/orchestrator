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
