# Stripe billing setup for Orchestrator

This adds authenticated subscription checkout and signed webhook processing for the Creator OS deployment. Stripe platform account verification is complete; live subscription checkout remains explicitly gated until the end-to-end test flow passes.

## 1. Install dependencies and deploy the database migration

Run `pnpm install` from the repository root. Apply `supabase/migrations/20261216220000_stripe_billing.sql` to the existing Supabase project and confirm the migration is present before release.

## 2. Add server-side Vercel environment variables

Set these for the Creator OS deployment (Preview first, then Production after verification):

- `STRIPE_SECRET_KEY`: server-side Stripe secret key for the Orchestrator platform account.
- `STRIPE_WEBHOOK_SECRET`: signing secret for the webhook endpoint registered below.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-only; never prefix it with `NEXT_PUBLIC_`.
- `STRIPE_PRICE_CREATOR_PRO`, `STRIPE_PRICE_BUSINESS_PRO`, `STRIPE_PRICE_FACTORY_PRO`, `STRIPE_PRICE_WEALTH_PRO`, `STRIPE_PRICE_PROPERTY_PRO`: actual recurring Stripe Price IDs for the corresponding plans. Confirm each product's CAD billing amount before enabling checkout; never invent IDs.
- `NEXT_PUBLIC_APP_URL=https://orchestrator2.vercel.app`: canonical app origin.
- `STRIPE_TEST_CHECKOUT_ENABLED=true`: Preview only, for a controlled test-mode checkout.
- `STRIPE_LIVE_CHARGES_ENABLED=false`: keep disabled until the test checkout and webhook cycle has passed and the owner explicitly approves live billing.

Never paste secret keys into chat, source control, client-side variables or issue comments. Do not expose the service-role key to the browser.

## 3. Register the webhook in Stripe

Production webhook URL already registered in Stripe:
`https://orchestrator2.vercel.app/api/stripe/webhook`

The handler is not live on the production deployment until this PR is merged and deployed. Keep the new subscription events disabled until the handler is live.

Subscribe to:
- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`

Copy the endpoint signing secret into `STRIPE_WEBHOOK_SECRET`. The existing Stripe endpoint currently lacks the four subscription events above; add them only after the production handler is deployed.

## 4. Checkout API

Authenticated browser requests POST `/api/stripe/checkout` with a Supabase access token in the Authorization bearer header and JSON body `{"plan":"creator_pro"}` (or business_pro, factory_pro, wealth_pro, property_pro). The server validates the user and configured recurring Price ID before redirecting to Stripe Checkout.

## Safety gates

- Stripe account verification currently reports `charges_enabled=true` and `payouts_enabled=true`.
- Live checkout still requires both Stripe account readiness and explicit `STRIPE_LIVE_CHARGES_ENABLED=true`.
- Test checkout requires `STRIPE_TEST_CHECKOUT_ENABLED=true` and test-mode Stripe credentials on the Preview environment.
- This integration covers Orchestrator subscription billing. It does not yet implement Stripe Connect seller onboarding, marketplace destination charges, seller payouts, refunds/disputes or supplier purchasing.
- No real purchases, customer charges, seller transfers or supplier payments are enabled by this billing foundation.
