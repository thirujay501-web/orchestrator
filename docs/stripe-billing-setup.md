# Stripe billing setup for Orchestrator

This branch adds authenticated Canadian-dollar subscription checkout and signed Stripe webhook processing for the Creator OS deployment. The connected Stripe platform account is verified and the Ontario, Canada tax registration is active. Live checkout remains locked until the full release test passes and the owner explicitly enables it.

## Live CAD plans created

| Plan | Monthly price | Stripe Price ID |
|---|---:|---|
| Creator Pro | $14.99 CAD | `price_1UnR5mIoDCB1dPvaeUF0KWCY` |
| Business Pro | $24.99 CAD | `price_1UnR5oIoDCB1dPvaa0MIG7KN` |
| Factory Pro | $39.99 CAD | `price_1UnR5pIoDCB1dPvag9n4FqOw` |
| Wealth Pro | $19.99 CAD | `price_1UnR5rIoDCB1dPvaQW5r2Mrx` |
| Property Pro | $29.99 CAD | `price_1UnR5sIoDCB1dPvaUnpko7i9` |

All five prices have been retrieved from Stripe and verified active, CAD-denominated, recurring monthly, with matching Orchestrator plan metadata. Applicable tax is added at checkout using Stripe Tax. Product tax code: `txcd_10103001` (SaaS for business use).

## 1. Database

The following migrations are applied to the connected Supabase project:

- `20261216221406_stripe_billing_subscriptions_and_webhook_events`
- `20261216225733_stripe_webhook_retry_and_subscription_readiness`
- `20261216225745_stripe_subscription_event_ordering`

The event ledger is private (RLS enabled, no public/authenticated policies). Unprocessed events can be retried. Subscription upserts are timestamp-ordered through a SQL function executable only by `service_role`.

## 2. Vercel environment variables

Production currently has:
- `STRIPE_SECRET_KEY` (server-only)
- `STRIPE_WEBHOOK_SECRET` (server-only)
- All five `STRIPE_PRICE_*_CAD` variables (encrypted)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_APP_URL=https://orchestrator2.vercel.app`
- `STRIPE_LIVE_CHARGES_ENABLED=false`

Preview currently has the Supabase public URL/key and needs dedicated Stripe test-mode configuration. Checkout and readiness use Vercel's deployment-specific `VERCEL_URL` for Preview, so the test webhook endpoint must target that exact Preview deployment URL rather than the Production domain.

Required server-only variable still missing in Vercel:
- `SUPABASE_SERVICE_ROLE_KEY`: copy the service-role secret from Supabase Project Settings → API Keys into Vercel as an encrypted variable for Production and Preview. Never use a `NEXT_PUBLIC_` prefix and never paste the value into chat or source control.

For Preview testing, configure test-mode values separately:
- `STRIPE_SECRET_KEY`: Stripe test-mode secret key
- `STRIPE_WEBHOOK_SECRET`: test webhook endpoint signing secret
- `STRIPE_TEST_CHECKOUT_ENABLED=true`
- Five test-mode monthly CAD Price IDs using the same variable names with Preview target only
- `SUPABASE_SERVICE_ROLE_KEY`

Keep `STRIPE_LIVE_CHARGES_ENABLED=false` in Production and Preview until testing succeeds and the owner explicitly approves live billing.

## 3. Stripe webhook

Existing production endpoint:
`https://orchestrator2.vercel.app/api/stripe/webhook`

The endpoint currently does not subscribe to the events this handler requires. After the updated handler is deployed, enable:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Do not add these events before the handler is deployed, because Production still serves `main`. Keep the existing endpoint signing secret in Vercel; adding events to the same endpoint does not require exposing it in source control.

## 4. Checkout API

Authenticated browser requests POST `/api/stripe/checkout` with a Supabase access token in the Authorization bearer header and JSON body `{"plan":"creator_pro"}` (or `business_pro`, `factory_pro`, `wealth_pro`, `property_pro`). The server validates the user, checks for an existing active subscription, verifies the Stripe price is the expected active CAD monthly plan, and creates a Stripe Checkout subscription session with automatic tax and billing address/tax ID collection.

## 5. Release checklist

- [ ] Add the server-only Supabase service-role key to Vercel Production and Preview.
- [ ] Configure dedicated Stripe test-mode keys and test prices.
- [ ] Create a test-mode webhook endpoint for the current Preview deployment URL and configure its signing secret.
- [ ] Deploy the branch and verify the build.
- [ ] Complete a test checkout and verify the subscription row is written to Supabase.
- [ ] Verify duplicate webhook delivery is idempotent and retry of a pending event succeeds.
- [ ] Add the four subscription webhook events to the existing Production endpoint after the handler is deployed.
- [ ] Verify user-scoped subscription reads and cancellation/update lifecycle.
- [ ] Obtain explicit owner approval before setting `STRIPE_LIVE_CHARGES_ENABLED=true`.

## Safety and scope

This integration covers Orchestrator subscription billing only. It does not implement Stripe Connect seller onboarding, marketplace destination charges, seller payouts, refunds/disputes, supplier ordering, public marketplace publishing or automated purchases. No customer charges, seller transfers or supplier payments have been made or enabled.

## Current deployment limitation

PR #16 remains a draft and is not merged. Vercel Hobby rejected a new preview deployment because the team exceeded 100 deployments in 24 hours. GitHub Actions jobs are failing before runner allocation (`runner_id=0`, no steps). No successful build of the latest branch has been verified; do not merge or enable live billing until validation passes.
