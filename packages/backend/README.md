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
- POST /api/storage/:product/objects — authenticated private upload (raw request body; set x-file-name, optional x-folder, and optional JSON x-tags headers; 100 MB maximum)
- GET /api/storage/:product/objects — list/search the signed-in user's objects (q, folder, limit query parameters)
- GET /api/storage/:product/objects/:id — authenticated private download by catalog ID
- DELETE /api/storage/:product/objects/:id — delete an owned object

## Central storage
Binary objects are stored in the configured Cloudflare R2 bucket. PostgreSQL migration 0004_central_storage.sql adds a private per-user object catalog and audit events. Objects are namespaced by product and user; all catalog routes scope reads and deletes to the authenticated user. Current API limits are 100 MB per object and 5 GB per user across products. The catalog supports filename search, folders, tags, timestamps and soft-delete metadata. This initial layer does not yet implement version history, organization-shared permissions, full-text document indexing, malware scanning, retention policies, backup/restore automation or a storage UI. Apply the migration before using these routes.

Files are namespaced by product and user. Add organization-membership authorization before team-shared assets.

## Automation
A five-minute Cron Trigger claims up to 20 due automation_jobs using row locks. The starter worker only completes noop jobs. Other job types are retried with backoff until explicit handlers are registered; no unconfigured email, billing, publishing or AI integration is represented as completed.

## Production hardening still required
Configure verified email, password reset, OAuth, rate limiting, upload validation/scanning, organization-level authorization, monitoring, backups, webhook signature verification, retention/export/deletion and restore tests. Never expose database or auth secrets in client-side code.
