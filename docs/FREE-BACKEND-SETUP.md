# Free-tier backend setup

This repository now has a shared backend package for Neon PostgreSQL, Better Auth, and Cloudflare R2. The five Next.js apps use the same auth implementation while retaining separate product boundaries.

## Services

- Neon: managed PostgreSQL.
- Better Auth: open-source authentication library.
- Cloudflare R2: object storage with a free monthly allowance.
- Cloudflare Workers: app/API hosting with a free usage tier.
- GitHub: source control and CI.

Free tiers have quotas and may change. $0 is the target within current allowances, not unlimited usage.

## 1. Create resources

1. Create a Neon project and database; copy its pooled PostgreSQL connection string.
2. Create a Cloudflare account and an R2 bucket.
3. Create an R2 API token restricted to that bucket with Object Read & Write. Save the access key and secret.
4. Create a Cloudflare API token with the minimum Workers deployment permissions.
5. Keep credentials in local environment files or deployment secrets. Never commit them.

## 2. Configure environment

Copy .env.example to .env.local and set DATABASE_URL, BETTER_AUTH_SECRET (at least 32 characters), BETTER_AUTH_URL, BETTER_AUTH_TRUSTED_ORIGINS, CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.

Each deployed app needs its own BETTER_AUTH_URL. Set production origins explicitly in BETTER_AUTH_TRUSTED_ORIGINS. The shared user database can support the suite, but organization and product authorization must still be enforced server-side.

## 3. Initialize Neon

Apply database/migrations/0001_neon_core.sql to a fresh Neon database using the Neon SQL Editor or psql. This creates Better Auth tables and shared organization, subscription, usage, and audit tables.

This is a new-database migration. It does not copy existing Supabase users or application records. Before moving live data, export it, map Supabase Auth IDs to Better Auth IDs, test in staging, and verify foreign keys and tenant access. The historical supabase/ migration remains untouched as a reference.

## 4. Install and run

From the repository root:

```bash
pnpm install
pnpm dev:creator
```

CreatorOS runs at http://localhost:3001. The other apps use pnpm dev:business, pnpm dev:factory, pnpm dev:wealth, and pnpm dev:property. Better Auth endpoints are mounted at /api/auth/*.

## 5. Cloudflare deployment

These are Next.js App Router projects. Deploy each with the OpenNext Cloudflare adapter using its current guide. Configure the Worker compatibility date and nodejs_compat required by Better Auth. Add each app's secrets to its own Worker environment. Never put database, auth, or R2 credentials in NEXT_PUBLIC variables.

For Worker-to-Neon connections, follow Cloudflare's Neon integration guidance. Hyperdrive is recommended for native Postgres drivers; Better Auth on Workers must use an HTTP-compatible database driver and must not retain a connection pool across requests. This package uses Neon's HTTP driver.

## Security and launch gates

- Add transactional email before enabling password reset or email verification.
- Add server-side organization authorization to every customer-data route before exposing customer records.
- Validate file type, size, ownership, and object key on the server before issuing upload URLs.
- Add rate limiting, origin checks, backups, restore tests, privacy/retention workflows, and monitoring.
- Stripe billing remains separate; verify Stripe webhooks before granting paid entitlements.
- Run install, typecheck, and production builds locally after provisioning environment variables. This change does not include live credentials or deployment.
