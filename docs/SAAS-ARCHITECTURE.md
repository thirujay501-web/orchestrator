# SaaS architecture and launch plan

## Product boundaries
Each product is independently deployable and has its own brand, domain, pricing, onboarding and data access policies. Shared packages provide common UI primitives, auth helpers, billing helpers and observability conventions. Do not share tenant data across products by default.

## Tenancy and authorization
- Every customer-owned row must include `user_id` or `organization_id`.
- Enable Postgres Row Level Security on every customer table.
- Enforce organization membership and role checks on the server, not only in the UI.
- Keep service-role credentials server-only. Never expose them through `NEXT_PUBLIC_*`.
- Add audit events for billing, exports, permission changes and destructive operations.

## Subscription model
Use Stripe Checkout for subscription signup, Stripe Customer Portal for self-service changes/cancellation, and signed webhooks as the source of truth for subscription state. Persist Stripe customer/subscription IDs and normalized entitlement state in the database. Do not grant paid access based only on a browser redirect. Verify webhook signatures, make event handling idempotent, and reconcile subscriptions periodically.

Suggested tiers (prices to be validated):
- Free: limited workspace and usage
- Pro: core automation and higher limits
- Team: shared workspaces, roles and collaboration
- Enterprise: negotiated controls, support and billing

## Data and compliance
Define data retention, deletion/export, privacy policy, terms, cookie consent where required, breach response, backups and restore testing. For Canadian customers, review PIPEDA and applicable provincial privacy requirements. Use a qualified professional for legal and tax review.

## Product-specific modules
- CreatorOS: content calendar, scripts, cross-platform asset library, sponsorship CRM, campaign reporting.
- Business Empire: contacts, lead pipeline, tasks, estimates, invoices, customer communications.
- AI App Factory: briefs, requirements, project templates, generated code review, deployments and usage metering.
- Wealth Empire: holdings, transactions, watchlists, research notes and risk summaries; no personalized trade execution in MVP.
- Property Empire: properties, units, leases, maintenance tickets, rent ledger and applicant workflow. Avoid storing unnecessary sensitive applicant data.

## Delivery sequence
1. Establish shared workspace, app shells, environment and deployment conventions.
2. Build CreatorOS MVP and validate onboarding + paid plan.
3. Build Business Empire using shared contacts, tasks and billing patterns.
4. Build App Factory with project lifecycle and metered AI jobs.
5. Build Wealth Empire with read-only portfolio workflows and data provenance.
6. Build Property Empire with tenant-scoped property operations.
7. Security review, automated tests, backups, observability and production launch.

## Current implementation scope
This commit lays down the monorepo, five product shells, shared design tokens and deployment/billing requirements. Production auth, database migrations, Stripe webhook processing, AI provider integrations and real platform connectors still require credentials and subsequent implementation/testing.
