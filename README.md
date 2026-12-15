# Orchestrator SaaS Suite

A five-product SaaS workspace built inside this repository:
1. CreatorOS AI — creator workflow and sponsorship operations
2. Business Empire AI — CRM, leads, quotes and invoicing
3. AI App Factory — app planning, scaffolding and project operations
4. Wealth Empire AI — portfolio tracking and research workflows (informational, not investment advice)
5. Property Empire AI — rental operations and tenant workflows

## Repository status

The original project archives are preserved at the repository root. The five Next.js apps and shared packages live in apps/ and packages/. The original Supabase migration is retained as historical reference; the new backend foundation is in packages/backend/ and database/migrations/.

## Architecture

- Turborepo + pnpm workspaces
- Five Next.js App Router applications
- Neon PostgreSQL for shared relational storage
- Better Auth for authentication
- Cloudflare R2 for object storage
- Cloudflare Workers / OpenNext as the intended deployment target
- Shared billing model and Stripe integration points (Stripe is not required for local development)

## Quick start

1. Install Node.js 20+ and pnpm 9+.
2. Copy .env.example to .env.local and configure Neon and Better Auth.
3. Apply database/migrations/0001_neon_core.sql to a fresh Neon database.
4. Run pnpm install.
5. Run one app: pnpm dev:creator, pnpm dev:business, pnpm dev:factory, pnpm dev:wealth, or pnpm dev:property.
6. Run all apps: pnpm dev.

Default local ports: CreatorOS 3001, Business Empire 3002, App Factory 3003, Wealth Empire 3004, Property Empire 3005.

## Backend setup

See docs/FREE-BACKEND-SETUP.md for Neon provisioning, Better Auth configuration, R2 setup, Cloudflare deployment guidance, and migration cautions. All secrets remain outside source control.

The current repository changes add the shared backend package and auth route mounts. They do not provision accounts, apply the database migration, migrate existing Supabase user records, configure transactional email, deploy Workers, or enable paid billing. Tenant-scoped authorization must be added to every customer-data API before production use.

## Billing and launch checklist

Stripe products/prices, signed webhook processing, transactional email, privacy policy, terms, tax settings, production domains, backups and monitoring must be configured before accepting real customers. Subscription entitlements must be granted only from verified server-side webhook events.

## Existing archives

The original ZIP deliverables remain unchanged. They should be unpacked and reviewed in a separate audit before importing reusable code; this backend change does not assume their internal contents.
