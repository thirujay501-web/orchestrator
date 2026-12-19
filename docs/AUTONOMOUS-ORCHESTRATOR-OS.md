# Autonomous Orchestrator Operating System

**Implementation branch:** `feat/autonomous-orchestrator-foundation`  
**Goal:** coordinate the existing Orchestrator suite as one measurable operating system for two equal revenue engines: the owner's service business and recurring-revenue software products.

This is an implementation plan and database foundation, not a claim that customer acquisition, messages, payments, or deployments are already live. Provider accounts, OAuth grants, credentials, production data, legal review and end-to-end tests are prerequisites for external execution.

## Product boundaries: preserve the existing modules

The existing 11 functional modules remain first-class surfaces:

1. Creator OS — content strategy, calendar, scripts, sponsorship pipeline.
2. Video Studio — video ideas, production, clipping and publishing queue.
3. Social Manager — channel planning, post drafts and performance.
4. Business Empire — CRM, sales pipeline, estimates, client delivery and invoices.
5. Wealth Empire — read-only portfolio context, watchlists and research journal.
6. Property Empire — properties, units, leases, maintenance and rent operations.
7. Airbnb Host OS — listing operations, guest-stay tasks and turnover planning.
8. Turo Fleet — vehicles, trip operations and maintenance.
9. AI App Factory — product briefs, app projects, build milestones and release tasks.
10. Automations — workflow definitions, schedules, run history, approvals and retries.
11. Integrations — OAuth connections, scopes, health and revocation.

Overview, Settings and the CEO/command layer are platform-wide navigation and control surfaces, not replacements for those modules. The five existing apps remain: CreatorOS AI, Business Empire AI, AI App Factory, Wealth Empire AI and Property Empire AI.

## Two equal revenue engines

### A. Service-business revenue

Use Business Empire as the operating path for renovation/service work:

- Capture inbound enquiries and qualified referrals.
- Record project type, service area, budget range, desired timing and source.
- Score and route leads; create a next-action reminder.
- Draft a discovery response and appointment options.
- Prepare estimate/quote drafts from owner-approved templates and pricing rules.
- Track quote sent, accepted, scheduled, in progress, completed and paid.
- Create project checklists, procurement reminders, change-order drafts and closeout follow-ups.
- Track deposits, invoice status and collected revenue only from verified payment/accounting events.

The first useful workflow is lead-to-quote-to-follow-up. The system must not invent prices, promise availability, send binding quotes or accept contractual terms without approved rules and explicit permission.

### B. SaaS recurring revenue

Treat Orchestrator and its five apps as the second engine:

- One central product website and consistent onboarding.
- Product-specific landing pages and clear use cases.
- Free trial/free tier with measured activation and usage limits.
- Customer discovery, demo scheduling, pilot onboarding and support.
- Subscription checkout, verified payment webhooks, entitlements, dunning and cancellation.
- Usage, retention, churn, support burden, gross margin and MRR reporting.
- Cross-sell only when a customer has a relevant use case and consent.

Do not launch five unrelated funnels at once. Validate one high-value workflow, then reuse the shared platform and module concepts.

## Agent / department responsibilities

| Agent | Routine work | External execution policy |
|---|---|---|
| CEO / Orchestrator | Daily priorities, KPI review, delegation, exception summaries | May schedule internal jobs; cannot override approval policy |
| Growth research | Find target segments, summarize public company information, identify likely fit | Respect provider terms, privacy and rate limits; do not scrape prohibited sources |
| Sales | Enrich permitted leads, score fit, prepare personalized drafts, schedule reminders | Sending first contact, bulk outreach or customer commitments requires approval until a compliant, tested allowlist exists |
| Marketing | Draft articles, demos, emails, social posts and campaign calendars | Publishing, paid promotion and bulk sending require approval |
| Fulfillment | Convert accepted work into project plans, checklists, onboarding and delivery tasks | Customer-facing promises, purchases and irreversible project changes require approval |
| Finance operations | Reconcile verified invoices/payments, summarize expenses, forecast cash flow | No trading, transfers, credit, refunds or spend without explicit authorization |
| Customer success | Detect stalled onboarding, prepare help responses, summarize support trends | Do not expose another tenant's records; sending sensitive responses requires review |
| Reliability | Check queues, retries, integrations, backups and deployment health | Production changes, deletion and credential rotation require owner approval |

## Event and job architecture

All automation follows a durable lifecycle:

1. A verified trigger occurs (schedule, authenticated user action, provider webhook or internal event).
2. Validate the tenant, permissions, payload schema, idempotency key and rate limit.
3. Create an auditable run record and enqueue a bounded job.
4. Evaluate workflow conditions and data minimization rules.
5. Execute only a registered handler with a least-privilege integration.
6. For protected actions, create an approval request and stop before execution.
7. On approval, re-check authorization, expiry, target and payload; execute once using an idempotency key.
8. Record provider confirmation, outcome, timestamps and safe error details.
9. Retry transient failures with exponential backoff; send exhausted jobs to a visible failed/dead-letter state.
10. Provide cancellation, replay and an audit history.

Never mark an action successful based only on a request being sent. Require a verified provider response or subsequent reconciliation.

## Approval and autonomy policy

Maximum autonomy means automatic execution for safe, reversible, low-risk internal work—not unlimited authority.

**Allowed after implementation and tests:** internal research, lead scoring, summaries, KPI calculations, task creation, reminders, draft generation, data validation, routine reports, health checks and retrying safe idempotent jobs.

**Approval required by default:** sending external messages, publishing content, creating or changing public listings, sending estimates or contracts, changing prices, accepting customer commitments, purchasing supplies, paid ads, refunds, subscriptions, financial account changes, tenant/guest communications, deleting records, changing production infrastructure, or accessing sensitive customer/property/financial information.

A narrow owner-configured allowlist can later permit specific low-risk actions with amount/recipient/channel caps, expiry, audit logs and an emergency stop. High-risk financial and destructive actions remain approval-gated.

## Integration model

Each customer-facing integration needs its own supported OAuth/API connection, provider-approved scopes, secure token storage, consent and disconnect flow, webhook verification, rate limiting and health checks. A ChatGPT-connected app or founder account does not grant the Orchestrator website permission to use that provider.

Start with:
- Email/calendar: draft and scheduling support; send only after explicit consent and approval policy.
- Payment processor: hosted checkout and signed webhooks; never store card data.
- CRM/lead source: import only permitted records and preserve provenance/consent.
- Website analytics: aggregate, privacy-conscious product metrics.
- Social/video: draft first; publish only through supported platform APIs and approved scopes.
- Accounting: read-only reconciliation initially.
- Property, Airbnb and Turo: do not imply API access until each provider integration is independently verified.

## Revenue and performance dashboard

Keep separate service and SaaS reporting, then show a combined company view.

**Service metrics:** qualified enquiries, response time, booked estimates, quote win rate, average project value, backlog, on-time completion, gross margin, receivables and cash collected.

**SaaS metrics:** visitors, signups, activated workspaces, time-to-first-value, trial-to-paid conversion, MRR, churn, net revenue retention, support load, gross margin and acquisition payback.

**Autonomy metrics:** jobs attempted, success rate, retry rate, approvals waiting, approval latency, cost per successful run, messages sent, opt-outs, provider errors and time saved only when measured.

Never display seeded revenue, invented customers, fake integrations or estimated savings as actuals. Label forecasts and assumptions separately from observed values.

## Free-first infrastructure

Use the existing repository's intended stack where its current code and deployed resources support it:

- GitHub for version control, CI and issue tracking.
- Neon PostgreSQL for shared relational records.
- Better Auth for identity and sessions.
- Cloudflare Workers for API and scheduled job execution.
- Cloudflare R2 for private object storage.
- Existing Vercel deployments while their build configuration is verified.
- Existing provider free tiers and quotas before adding paid services.

Free allowances are limited and change over time. AI inference, email delivery, payment processing, CRM enrichment and higher usage may incur charges. Every integration should have a spend cap, quota monitor and disabled-by-default fallback. Do not add paid services silently.

## Foundation added in this branch

Migration `0002_autonomous_os.sql` adds tenant-scoped structures for:
- CRM contacts and opportunities.
- Workflow definitions and execution history.
- Approval requests.
- Activity events.
- Integration connection status and granted scopes.
- Outbound suppression records.

It intentionally stores references to secrets, not raw OAuth tokens or API keys. It does not create live provider connections or execute external actions. Existing `automation_jobs`, users, organizations, subscriptions and app archives are preserved.

## Build sequence and acceptance gates

### Milestone 1 — Trustworthy operating core
- Review and apply migrations to a fresh/staging Neon database.
- Confirm Better Auth sign-in, session expiry and organization membership checks.
- Implement tenant-scoped CRM/workflow/approval APIs.
- Add job claiming with locking, idempotency, retry/backoff, timeout, cancellation and dead-letter handling.
- Add audit logging, rate limits, retention and emergency stop.
- Pass tests proving one tenant cannot read or change another tenant's records.

### Milestone 2 — First revenue workflow in each engine
- Service: enquiry → qualification → estimate draft → approved follow-up → booked project → verified invoice/payment status.
- SaaS: waitlist/signup → onboarding → first successful workflow → approved demo/follow-up → hosted checkout → verified subscription entitlement.
- Test with internal records and sandbox accounts before live customers.

### Milestone 3 — Scheduled operating cadence
- Morning: queue health, new leads, urgent customer tasks, cash/receivables and product exceptions.
- Daily: draft marketing and sales actions, summarize pipeline changes, generate fulfillment checklists.
- Weekly: conversion, retention, margin, failed automations, integration health and next experiments.
- Monthly: pricing, cohort retention, product usage, costs and capacity review.

Schedules must be timezone-aware, tenant-configurable and observable. The owner can pause all external actions globally or by integration.

### Milestone 4 — Expand modules and acquisition
- Add the next module only when a customer problem and measurable outcome justify it.
- Use content and referral loops before paid acquisition.
- Expand integrations only after provider permissions and support costs are understood.
- Run experiments with explicit hypotheses, budgets and stop conditions.

## Launch blockers (must be completed, not assumed)

- Apply and verify migrations in staging.
- Confirm production secrets and database connection.
- Implement and test tenant-scoped authorization on every data API.
- Implement registered job handlers; the current main-branch Worker only handles `noop`.
- Configure OAuth providers, email delivery and signed webhooks.
- Implement Stripe Checkout, webhook signature verification, entitlements, refunds/cancellations and customer portal before charging.
- Test exports, account deletion, backup restoration, monitoring and incident response.
- Run typecheck, build, unit/integration tests and production smoke tests.
- Review privacy, CASL/anti-spam requirements, terms, tax and consumer/business obligations for Canada and any markets served.

**No revenue is guaranteed.** Automation can lower operating effort and improve consistency, but customers, demand, trust, product value and cash collection still have to be earned and measured.
