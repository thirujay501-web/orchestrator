# Stripe billing setup for Orchestrator

This installs authenticated subscription checkout and signed webhook processing for the Creator OS deployment.

## 1. Install dependencies and deploy the database migration

Run `pnpm install` from the repository root so the Stripe SDK is resolved. Apply `supabase/migrations/20261216220000_stripe_billing.sql` to the existing Supabase project.

## 2. Add server-side Vercel environment variables

Set these for the Creator OS deployment (Production and Preview as appropriate):

- `STRIPE_SECRET_KEY`: restricted/server-side Stripe secret key for the Orchestrator platform account.
- `STRIPE_WEBHOOK_SECRET`: signing secret for the webhook endpoint below.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-only; never prefix it with `NEXT_PUBLIC_`.
- `STRIPE_PRICE_CREATOR_PRO`, `STRIPE_PRICE_BUSINESS_PRO`, `STRIPE_PRICE_FACTORY_PRO`, `STRIPE_PRICE_WEALTH_PRO`, `STRIPE_PRICE_PROPERTY_PRO`: recurring Stripe Price IDs for the corresponding plans.
- `NEXT_PUBLIC_APP_URL`: canonical deployed app origin.
- `STRIPE_LIVE_CHARGES_ENABLED=false`: leave false until Stripe confirms account activation and a successful test-mode checkout/webhook cycle.

Never paste secret keys into chat, source control, client-side variables or issue comments.

## 3. Register the webhook in Stripe

Endpoint: `https://YOUR-APP-DOMAIN/api/stripe/webhook`

Subscribe to:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Copy the endpoint signing secret into `STRIPE_WEBHOOK_SECRET`.

## 4. Checkout API

Authenticated browser requests POST `/api/stripe/checkout` with a Supabase access token in the Authorization bearer header and JSON body `{"plan":"creator_pro"}` (or business_pro, factory_pro, wealth_pro, property_pro). The server validates the user and configured recurring Price ID before redirecting to Stripe Checkout.

## Safety gates

- Live checkout requires both Stripe `charges_enabled=true` and explicit `STRIPE_LIVE_CHARGES_ENABLED=true`.
- Test checkout requires `STRIPE_TEST_CHECKOUT_ENABLED=true`.
- The connected Stripe account currently reported charges and payouts disabled, so live checkout must remain locked.
- This integration covers Orchestrator subscription billing. It does not yet implement Stripe Connect seller onboarding, marketplace destination charges, seller payouts, refunds/disputes or supplier purchasing.
