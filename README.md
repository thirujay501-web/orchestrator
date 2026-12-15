# Orchestrator SaaS Suite

Five independently deployable products share one Supabase project:
1. CreatorOS AI — creator workflow and sponsorship operations
2. Business Empire AI — CRM, leads, quotes and invoicing
3. AI App Factory — app planning, scaffolding and project operations
4. Wealth Empire AI — read-only portfolio tracking and research
5. Property Empire AI — rental operations and tenant workflows

## Current backend direction
- GitHub: source control and CI
- Supabase: shared PostgreSQL, Auth, private Storage and Row Level Security
- Vercel: planned frontend hosting for the five Next.js apps
- Stripe: planned subscriptions and billing integration

The shared Supabase browser client is in `packages/backend-client`. All five apps already depend on this workspace package. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in each app's local and Vercel environments. The project URL currently configured in `.env.example` is the user's Supabase project URL; the publishable key is intentionally left blank and must be entered locally or in Vercel, never committed.

## Database setup
Run the SQL in `supabase/migrations/20261215000100_initial.sql` once in Supabase Dashboard → SQL Editor. It creates the shared profiles, workspaces, workspace membership, app records and automation job tables, enables Row Level Security, and creates a private `orchestrator-assets` Storage bucket with per-user folder policies.

## Local development
1. Install Node.js 20+ and pnpm 9+.
2. Copy `.env.example` to `.env.local` at the repository root.
3. Fill in the Supabase publishable key locally.
4. Run `pnpm install` then `pnpm dev:creator`, `pnpm dev:business`, `pnpm dev:factory`, `pnpm dev:wealth` or `pnpm dev:property`.

## Migration safety
The former Neon + Cloudflare Worker backend remains in the repository temporarily. Do not delete its database, bucket, secrets or deployment until Supabase schema, authentication, storage and each app have been tested. Stripe checkout/webhooks, app-specific CRUD, automation handlers, OAuth integrations, Vercel deployments and end-to-end tests remain future implementation work.

## Original project archives
Original ZIP archives remain preserved at the repository root. Their binary contents have not yet been inspected, so reusable code has not been imported blindly.
