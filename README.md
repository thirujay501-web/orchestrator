# Orchestrator SaaS Suite

A five-product SaaS workspace built inside this repository:
1. CreatorOS AI — creator workflow and sponsorship operations
2. Business Empire AI — CRM, leads, quotes and invoicing
3. AI App Factory — app planning, scaffolding and project operations
4. Wealth Empire AI — portfolio tracking and research workflows (informational, not investment advice)
5. Property Empire AI — rental operations and tenant workflows

## Repository status
The original project archives are preserved at the repository root. The new implementation lives in `apps/` and `packages/`; no existing archives are overwritten.

## Architecture
- Turborepo + pnpm workspaces
- Next.js App Router applications
- Shared UI, configuration and SaaS billing packages
- Stripe Checkout, Customer Portal and webhook integration points
- Supabase Auth / Postgres integration points
- Per-app environment configuration; secrets are never committed

## Quick start
1. Install Node.js 20+ and pnpm 9+.
2. Run `pnpm install`.
3. Copy `.env.example` to `.env.local` and configure credentials.
4. Run one app: `pnpm dev:creator`, `pnpm dev:business`, `pnpm dev:factory`, `pnpm dev:wealth`, or `pnpm dev:property`.
5. Run all apps: `pnpm dev`.

Default local ports: CreatorOS 3001, Business Empire 3002, App Factory 3003, Wealth Empire 3004, Property Empire 3005.

## Billing and launch checklist
Stripe products/prices, webhook endpoint, Supabase project, OAuth providers, transactional email, privacy policy, terms, tax settings and production domains must be configured before accepting real customers. See `docs/SAAS-ARCHITECTURE.md`.

## Existing archives
The original ZIP deliverables remain unchanged. They should be unpacked and reviewed in a separate audit before importing reusable code; this first implementation does not assume their internal contents.
