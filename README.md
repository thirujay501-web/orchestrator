# Orchestrator SaaS Suite

Five independently deployable products share one backend platform:
1. CreatorOS AI — creator workflow and sponsorship operations
2. Business Empire AI — CRM, leads, quotes and invoicing
3. AI App Factory — app planning, scaffolding and project operations
4. Wealth Empire AI — read-only portfolio tracking and research
5. Property Empire AI — rental operations and tenant workflows

## Shared backend architecture
- GitHub: source control, project history and CI
- Neon: PostgreSQL database
- Better Auth: identity and sessions
- Cloudflare R2: private user-scoped file storage
- Cloudflare Workers: central API and scheduled automation
- Drizzle ORM: typed schema and migrations
- Stripe: planned subscriptions and billing integration

The original ZIP archives remain preserved at the repository root. Their binary contents have not yet been inspected, so reusable code has not been imported blindly.

## Local development
1. Install Node.js 20+ and pnpm 9+.
2. Run pnpm install.
3. Configure packages/backend/.dev.vars using packages/backend/.dev.vars.example.
4. Create the R2 bucket configured in packages/backend/wrangler.jsonc.
5. Generate/review/apply database migrations with pnpm db:generate and pnpm db:migrate.
6. Start the API with pnpm dev:backend.
7. Start a product with pnpm dev:creator, pnpm dev:business, pnpm dev:factory, pnpm dev:wealth or pnpm dev:property.

Set NEXT_PUBLIC_API_URL in each app's deployment environment to the Worker URL. Never expose DATABASE_URL, BETTER_AUTH_SECRET or Stripe secrets in client variables.

## Status
The five Next.js product shells, shared billing plan catalogue, backend Worker, Better Auth configuration, Neon/Drizzle schema, R2 upload/download routes, scheduled automation-job dispatcher, CI workflow and setup documentation are committed. Production credentials, migrations, app-specific CRUD, Stripe checkout/webhooks, product-specific automation handlers, OAuth integrations, deployment and end-to-end testing are still required.
