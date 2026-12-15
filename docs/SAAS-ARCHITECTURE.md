# SaaS architecture and launch plan

## Shared platform
- GitHub is the source of truth for code and CI.
- Neon PostgreSQL is the shared database.
- Better Auth provides identity and sessions through the central Worker.
- Cloudflare R2 stores private user-scoped files.
- Cloudflare Workers hosts the shared API and scheduled job dispatcher.
- Drizzle ORM manages schema changes.
- Stripe subscription checkout, customer portal and webhooks are planned but not yet implemented.

## Product boundaries and data isolation
Each product is independently deployable and has its own brand, domain, pricing and product tables. Every customer-owned record must be scoped to a user or organization. Server routes must verify the session and organization membership before reading or mutating records. R2 keys are namespaced by product and authenticated user. Add organization-level authorization before enabling shared team assets.

## Authentication
Better Auth runs in the central Worker. Its PostgreSQL schema must be generated/reviewed with the Better Auth CLI whenever auth options or plugins change. Configure a high-entropy secret, trusted origins, email verification, password reset, rate limiting and OAuth providers before production.

## Subscriptions
Stripe Checkout, Customer Portal and signed webhooks are not yet connected. When implemented, signed webhooks must be the source of truth for subscription state. Persist Stripe IDs and normalized entitlements, make webhook processing idempotent, and reconcile state periodically. Never grant paid access from a browser redirect alone.

## Automation
The Worker has a five-minute Cron Trigger and a database-backed automation job queue with row-lock claiming, attempts and retry backoff. Only the noop job type is currently handled. Register explicit handlers for creator publishing, business follow-ups, app builds, portfolio refresh and property reminders only after each provider and permission is configured. Add monitoring, dead-letter handling and operator replay controls.

## Security and compliance
Keep all secrets server-side. Validate file types and sizes, scan uploads, apply rate limits, audit sensitive actions, implement data export/deletion and retention, and test backup restoration. Review Canadian privacy obligations and obtain legal/tax review as appropriate. The Wealth product is informational and read-only in its initial scope.

## Existing project archives
The original ZIPs are preserved. Inspect each archive's contents, license, dependencies and security posture before importing code. The GitHub text-fetch interface did not decode the ZIP binaries, so this implementation does not claim that any archive code has been reused.
