# Orchestrator SaaS Suite

Orchestrator is a universal operating system for individuals and businesses. Its three equal pillars are a configurable dashboard, an AI operating assistant, and workflow automation/integrations. GitHub is the source of truth for code; the five Next.js products share a central backend and can be deployed independently.

**Product architecture and delivery plan:** [Universal OS Foundation](docs/UNIVERSAL-OS-FOUNDATION.md). This is the canonical direction for personal/business workspaces, shared modules, security boundaries, AI action approvals, and phased delivery.

## Product suite
1. **CreatorOS AI** — content planning, scripts, sponsorship CRM and campaign reporting.
2. **Business Empire AI** — CRM, leads, pipeline, follow-ups, quotes and invoicing.
3. **AI App Factory** — product briefs, reusable app blueprints, milestones and build operations.
4. **Wealth Empire AI** — read-only portfolio tracking, watchlists and research.
5. **Property Empire AI** — properties, units, leases, maintenance and rent operations.

The main Orchestrator dashboard lives in `apps/creator-os` and provides unified navigation for the suite. The existing Creator OS, Video Studio, Social Manager, Business Empire, Wealth Empire, Property Empire, Airbnb Host OS, Turo Fleet, AI App Factory, Automations, and Integrations concepts are preserved as the universal module catalog.

## Canonical backend direction
The intended shared backend in this repository is:
- **Neon PostgreSQL** for application data.
- **Better Auth** for email/password identity and sessions.
- **Cloudflare Workers** for the API and scheduled job dispatcher.
- **Cloudflare R2** for private, user-scoped file storage.
- **Drizzle ORM** for schema and migrations.
- **GitHub Actions + Vercel/Cloudflare** for CI and deployment, using existing free/Starter allowances first.

The Worker implementation is in `packages/backend`; the shared browser/server client helpers are in `packages/backend-client`. Configure the backend's secrets from `packages/backend/.dev.vars.example` for local development and Wrangler secrets for production. Never commit real credentials.

## Important migration note
This repository also contains Supabase client/migration artifacts and an older Supabase-oriented `.env.example`. They are **not proof that the Supabase migration is complete or that the five products currently use Supabase**. The live backend implementation and architecture guide use Neon + Better Auth + Cloudflare R2. Preserve the Supabase project, migrations, bucket and any existing data until the Neon/R2 deployment and all required data have been verified. Do not run both database stacks as if they were one shared source of truth.

## Local development
1. Install Node.js 20+ and pnpm 9+.
2. Configure local secrets using `packages/backend/.dev.vars.example` and each app's required public API URL.
3. Run `pnpm install` from the repository root.
4. Run the desired product with `pnpm dev:creator`, `pnpm dev:business`, `pnpm dev:factory`, `pnpm dev:wealth` or `pnpm dev:property`.
5. Run the backend with `pnpm dev:backend`.

## Database and backend
Review the Drizzle schema and migration history in `packages/backend` before applying migrations. Set production secrets with Wrangler, configure trusted origins and production CORS, then deploy with `pnpm deploy:backend`. Confirm `GET /health`, authentication, private R2 upload/download and job processing before routing real customer traffic.

## Automation status
The Worker currently has a scheduled job dispatcher, but only the `noop` job type is implemented. Other job types must remain queued/retried or fail visibly until a tested handler is registered. Do not represent AI publishing, email sending, billing, or other external actions as active just because an integration appears in the dashboard.

## Integrations and customer permissions
ChatGPT-connected plugins can assist the founder's internal operating workflow. They do **not** automatically grant the Orchestrator website access to a user's connected ChatGPT accounts. Customer-facing integrations require their own supported OAuth/API connection, explicit scopes, secure token storage, and provider terms compliance. Keep read-only integrations read-only until write scopes and approval flows are implemented.

## Billing and launch readiness
Free, Pro and Team are product concepts, not active paid subscriptions. Stripe Checkout, signed webhooks, customer portal, entitlement enforcement, product-specific CRUD, production OAuth, monitoring, backups, export/deletion, and end-to-end tests must be completed before paid public launch. Never grant paid access based only on a browser redirect.

## Original project archives
Original ZIP archives remain preserved at the repository root. Inspect licenses, dependencies and security posture in a safe workspace before importing code; do not overwrite the source archives.
