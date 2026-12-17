# Orchestrator Revenue Engine

## Objective

The business target is CAD $10,000,000 in annual net profit. This is a long-term operating objective, not a forecast or a guarantee. The game module is excluded from this plan.

## What the one-click launch does today

The dashboard's **Launch revenue workflow** action:
1. Requires an authenticated workspace owner.
2. Creates or reuses the workspace's Revenue Engine automation definition.
3. Sends an idempotent Inngest event.
4. Verifies workspace ownership again in the background worker.
5. Creates a tracked run and 11 actionable tasks in the Business module.
6. Records task details and run status in `automation_runs`.

The launch pack covers ideal-customer definition, demand validation, offer and pricing, landing page/demo, Stripe setup, CRM, verified prospect sourcing, compliant outreach, onboarding, profit measurement and scale review.

It is deliberately a planning-and-task-creation workflow. It does not scrape leads, send email, publish content, create Stripe prices, charge customers, buy ads, issue refunds or make binding commitments. Those integrations need their own verified connections and approval gates.

## $10M annual net-profit math

Required annual revenue depends on the achieved net margin:

| Net margin | Annual revenue required |
|---:|---:|
| 10% | $100,000,000 |
| 15% | $66,666,667 |
| 20% | $50,000,000 |
| 25% | $40,000,000 |
| 30% | $33,333,333 |
| 40% | $25,000,000 |

These are arithmetic scenarios, not a forecast. The company must define whether its target is profit before or after corporate income tax, and reconcile revenue, refunds, chargebacks, cost of delivery, payroll, software, marketing, overhead, financing and tax with professional accounting support.

## Existing Orchestrator CAD subscriptions

The connected live Stripe account currently has these active recurring monthly prices:

| Product | Price |
|---|---:|
| Creator Pro | CAD $14.99/month |
| Business Pro | CAD $24.99/month |
| Factory Pro | CAD $39.99/month |
| Wealth Pro | CAD $19.99/month |
| Property Pro | CAD $29.99/month |

These prices were read from the connected Stripe account's active CAD recurring Prices and matched to the five production Vercel Price ID variables. They are product subscription prices, not a forecast of sales or profit. The live-payment kill switch is currently off.

## Stripe billing setup

Server-side environment variables:
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_CREATOR_PRO_CAD`
- `STRIPE_PRICE_BUSINESS_PRO_CAD`
- `STRIPE_PRICE_FACTORY_PRO_CAD`
- `STRIPE_PRICE_WEALTH_PRO_CAD`
- `STRIPE_PRICE_PROPERTY_PRO_CAD`
- `STRIPE_LIVE_CHARGES_ENABLED` (must remain `false` until all live-payment checks pass)
- `NEXT_PUBLIC_SITE_URL`
- Existing Supabase `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`

Create the recurring CAD Prices in Stripe first. Do not invent or assume customer-facing prices. Set each Price ID in Vercel's server-side environment variables; never expose the secret key in a `NEXT_PUBLIC_` variable.

Public page: `/pricing` displays the five configured CAD subscription prices, supports magic-link sign-in, and then opens authenticated Stripe Checkout. The workspace Revenue Engine links to this page.

Routes:
- `GET /api/billing/plans`: reads the five configured Orchestrator CAD recurring prices from Stripe.
- `POST /api/billing/checkout`: authenticated subscription checkout; only accepts the three configured plan keys.
- `POST /api/billing/portal`: creates a Stripe customer portal session for the signed-in account.
- `POST /api/billing/webhook`: verifies the Stripe signature, retrieves subscription state where needed, and updates `billing_subscriptions`.

Configure the Stripe webhook destination to:
`https://orchestrator2.vercel.app/api/billing/webhook`

Subscribe it to at least:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Existing Vercel configuration has the five CAD product Price ID variables and Stripe secret/webhook variables in Production; the `STRIPE_LIVE_CHARGES_ENABLED` kill switch is currently `false`. The checkout endpoint blocks live-mode charges while that switch is false. The connected live Stripe account currently has no webhook endpoints registered, so subscription synchronization is not live yet. The production Vercel environment also does not yet contain `INNGEST_EVENT_KEY` or `INNGEST_SIGNING_KEY`, so background scheduling is not enabled. The direct server-side launch fallback can still create the task pack after deployment. Register the Stripe webhook and configure Inngest only after the code is deployed and the matching secrets are installed. Test with Stripe test-mode credentials and test Price IDs first. Verify signature handling, duplicate event delivery, subscription changes, cancellation and portal access before switching to live mode. A browser success redirect is not proof of payment; the verified webhook and Stripe records are the source of truth.

## Automation prerequisites

Required for the Revenue Engine launch:
- Supabase Auth and a cloud workspace.
- `INNGEST_EVENT_KEY` configured in the server environment.
- Inngest app registered with `/api/inngest`.
- `INNGEST_SIGNING_KEY` configured for the deployed Inngest endpoint.
- `SUPABASE_SERVICE_ROLE_KEY` stored server-side for the background worker.

The worker uses existing `automation_definitions`, `automation_runs`, and `app_records` tables. Stripe billing uses the additive `workspace_subscriptions` table so one customer can hold separate Creator, Business, Factory, Wealth and Property subscriptions without overwriting a single user-level subscription row. RLS allows users to read only their own subscription rows; server-side webhook writes use the service role.

## CRM and prospect pipeline

The Business module now includes a private CRM pipeline backed by `public.crm_leads`. It records company/contact details, lead source, pipeline stage, estimated CAD value, next action, consent basis/evidence and unsubscribe status. Row-level security limits each lead to the authenticated workspace owner who created it.

The CRM is a recordkeeping and pipeline tool, not a lead scraper or email sender. A lead with unknown consent remains a prospect record only; it must not be treated as permission to send marketing messages. The app currently has no automatic outreach sender.

## Canadian customer outreach controls

Before enabling email or text campaigns, store evidence of the applicable consent or exemption, source and date, sender identification, unsubscribe state and suppression history. CASL generally requires prior express or implied consent, sender identification/contact information and a working unsubscribe mechanism for commercial electronic messages. Determine the legal basis for each contact; a public business email is not blanket permission. See the CRTC's [CASL FAQ](https://crtc.gc.ca/eng/com500/faq500.htm) and [guidance on implied consent](https://crtc.gc.ca/eng/com500/guide.htm).

## Approval policy

Safe to automate after validation:
- Internal research, summaries and draft creation.
- CRM deduplication and lead scoring using approved data.
- Task creation, reminders and reporting.
- Customer workspace provisioning after a verified paid event, once tested.

Require explicit approval and audit logs:
- Sending external marketing messages or publishing.
- Advertising spend and supplier purchases.
- Price changes, discounts, refunds and credits.
- Contracts, customer commitments and account changes.
- Any brokerage order.

## Operational rollout

1. Configure and test Inngest in a non-production or test environment.
2. Run the Revenue Engine launch and confirm 11 Business tasks and a succeeded run.
3. Configure Stripe test-mode products/prices and webhook; complete a test checkout.
4. Verify billing row updates, customer portal and duplicate webhook idempotency.
5. Build and test CRM consent tracking and unsubscribe suppression before any outreach.
6. Add a human-reviewed sales campaign, then measure qualified leads, conversion, CAC, gross margin, net margin and retention.
7. Only automate the next external action after it has a verified integration, rate limits, audit trail, owner and kill switch.

## Current limitations

This implementation is not a fully autonomous money-making system. The launch pack is a tracked work plan. It does not automatically source prospects or send campaigns. The pricing page and checkout code are committed, but live checkout remains disabled, the webhook is not registered, paid entitlements are not yet provisioned, and a production build/deployment has not been verified. No payment or customer sale is claimed by this document.


## Apollo prospecting integration

The Business workspace now includes an Apollo Prospecting module. It calls Apollo's People API Search from a server route, accepts user-entered job titles and company-headquarters location, defaults the location field to Ontario, Canada, and lets the owner save selected matches into the Orchestrator CRM. Apollo's search endpoint does not return email addresses or phone numbers; enrichment is a separate credit-consuming action and is not automatically triggered.

Required server-only Vercel environment variable:
- `APOLLO_API_KEY`

Create a scoped Apollo API key with only the People API Search permissions required by this integration. Add it in Vercel Project Settings → Environment Variables for Preview and Production as appropriate. Never use a `NEXT_PUBLIC_` prefix and never paste the key into chat or source control. The key is not currently configured in Vercel, so the module will show setup required until it is added. Apollo's current connected Context Center profile is for POWERFUL BUILDERS and gaming/creator services; do not reuse it as Orchestrator's ICP without reviewing and approving a distinct Orchestrator positioning profile.

Prospects saved from Apollo enter CRM with consent basis `unknown`. Saving a record does not create consent, trigger enrichment, send a message, or enroll a contact in a sequence. Canadian CASL controls remain mandatory before any commercial electronic message.

## Private workspace Memory Vault

The System section now includes Memory Vault, backed by `public.workspace_memory`. It stores user-owned notes, decisions, preferences, project context, processes, customer context and ideas, with tags, importance, pinning and archive controls. The table has RLS enabled and a policy restricting all operations to the authenticated workspace owner who created the row.

When the owner is signed in, the AI route retrieves up to 20 active memories (pinned first, then most recently updated), capped to 5,000 characters, and supplies them as reference context to the AI model. The assistant treats memory as reference data, not as instructions. The Memory Vault is private to the workspace owner; it is not shared with other workspace members. Do not store passwords, API keys, payment credentials or other secrets in memory.

Migration `20261217033509_workspace_memory_vault_private_notes` has been applied to the connected Supabase project and the table's RLS flag and policy have been verified.

## Build and deployment verification

GitHub Actions CI was expanded to run on feature-branch pushes and pull requests, with a full workspace build and Creator OS/backend type-check steps. The latest observed Actions runs ended in failure before reporting any executed steps; their job summaries contain no step logs. This is not a passing build and must be investigated before merge.

The local execution environment for this session does not have the repository checkout and dependency cache required to run `pnpm install`, `pnpm build` and `pnpm --filter creator-os typecheck` locally. Do not label the current branch as locally validated or prebuilt. Vercel's latest inspected failed deployment was built from an older commit (`9808234`) and failed on a duplicate `reconnect` declaration in the SnapTrade connect route; the source fix is committed later on the feature branch, but no newer deployment has verified it. Do not promote to Production until a clean build, preview smoke test, billing webhook test, and entitlement tests pass.

## Tax setup

The owner confirmed that the business is registered for GST/HST. This confirmation alone does not configure Stripe Tax or establish the registration number, effective date, province-specific treatment, tax codes, or whether the correct registration is active in Stripe. Keep live charges disabled until the Stripe Tax registration and product tax settings are verified in the Stripe account.
