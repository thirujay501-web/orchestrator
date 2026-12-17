# Stripe Integration Status

## Implemented in the application

- Authenticated server-side Checkout Session creation for the five CAD subscription plans.
- Authenticated Customer Portal session creation and user-scoped subscription status retrieval. A live default Stripe portal configuration exists with customer updates, payment-method updates, invoice history, cancellation-at-period-end and pausing enabled; plan switching is disabled in that configuration.
- Stripe webhook endpoint: `POST /api/billing/webhook`.
- Raw-body Stripe signature verification with a 300-second timestamp tolerance and constant-time HMAC comparison.
- Persistent event-ID de-duplication and retry handling in Supabase.
- Subscription state synchronization to `workspace_subscriptions`.
- Product entitlement synchronization to `workspace_entitlements`.
- Out-of-order subscription event protection using Stripe event creation timestamps.
- Audit retention for refund, dispute, and early-fraud warning events, including a best-effort link to the related Stripe Subscription through Charge → Invoice / PaymentIntent. These events are recorded for review; the handler does not automatically refund customers or revoke access based on a risk signal.

## Webhook events to register

Register only events the application handles:

```text
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
customer.subscription.paused
customer.subscription.resumed
invoice.paid
invoice.payment_failed
invoice.payment_action_required
charge.refunded
charge.dispute.created
radar.early_fraud_warning.created
```

## Endpoint

Production endpoint URL:

```text
https://orchestrator2.vercel.app/api/billing/webhook
```

Use the matching Stripe environment (test or live) when creating the endpoint. Copy that endpoint's signing secret (`whsec_...`) into Vercel as the sensitive server-side variable `STRIPE_WEBHOOK_SECRET` for the same deployment environment. Do not commit or paste the secret into source code.

## Required Vercel environment variables

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never use a `NEXT_PUBLIC_` prefix)
- `STRIPE_WEBHOOK_SECRET`
- Optional: `STRIPE_PORTAL_CONFIGURATION_ID` (the connected live Stripe account already has an active default portal configuration)
- `STRIPE_SECRET_KEY` (needed to reconcile Checkout and invoice events to the canonical subscription object)
- `STRIPE_PRICE_CREATOR_PRO_CAD`
- `STRIPE_PRICE_BUSINESS_PRO_CAD`
- `STRIPE_PRICE_FACTORY_PRO_CAD`
- `STRIPE_PRICE_WEALTH_PRO_CAD`
- `STRIPE_PRICE_PROPERTY_PRO_CAD`
- `STRIPE_LIVE_CHARGES_ENABLED=false` until live billing has been separately approved and verified

Use separate Stripe test and live credentials, Price IDs, and webhook signing secrets. A test-mode webhook must use a test-mode signing secret and test-mode API key; a live-mode webhook must use live-mode values. The route checks that the webhook event mode matches the configured Stripe API key before retrieving subscriptions. Vercel currently has the required production environment-variable names configured (including the service-role key, Stripe secret, webhook secret, and five CAD Price IDs); their secret values were not read or exposed. The preview environment does not currently have the complete billing secret set.

## Database

Migrations `20261217180415_stripe_webhook_delivery_audit.sql` and `20261217180734_stripe_risk_event_subscription_links.sql` add object ID, event creation time, mode, error detail, related subscription ID, and indexes to the existing private `stripe_webhook_events` ledger. The webhook uses the Supabase service-role key server-side; no public table policy is added.

## Checkout configuration caveat

The existing Checkout route was configured earlier with `ui_mode=hosted_page`. Stripe's public Checkout API uses `ui_mode=hosted` for the standard hosted page. Verify and correct that value before relying on customer checkout. Also confirm the five configured Price IDs exist in the same Stripe mode as `STRIPE_SECRET_KEY`. Checkout cannot be called production-ready until a real test-mode Session is created and completed successfully.

## Verification checklist

1. Confirm the Vercel variables above exist in the intended environment, without exposing their values.
2. Register the endpoint above in Stripe test mode and configure its returned `whsec_...` in Vercel.
3. Deploy the branch, then update the existing live endpoint's event subscriptions as described above. Send a Stripe test event through a separate test-mode endpoint once test credentials and a matching test signing secret are configured.
4. Confirm valid signatures are accepted, invalid signatures return HTTP 400, and duplicate event IDs are ignored after successful processing.
5. Complete a test-mode subscription checkout and confirm the subscription and matching entitlement rows update in Supabase.
6. Trigger a test renewal failure and confirm the subscription status and entitlement reflect the Stripe subscription's canonical state.
7. Verify refund, dispute, and early-fraud events appear in the event ledger for review.
8. Configure the live endpoint and live secret separately only after all test-mode checks pass and the user explicitly authorizes live billing.

## Important

- Webhook fulfillment is the source of truth; do not grant paid access from the browser return URL.
- Failed webhook processing returns HTTP 500 so Stripe can retry. Successful duplicate deliveries return HTTP 200 without reprocessing.
- Refund, dispute, and fraud events are audit-only in this implementation. No automatic refunds, payouts, or financial transfers are initiated.
- Stripe Tax is currently disabled. Before charging customers in jurisdictions where tax registration is required, confirm the account's registrations and tax configuration before enabling automatic tax.
- Live charges remain disabled by default.
