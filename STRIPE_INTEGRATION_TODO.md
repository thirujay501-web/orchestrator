# Stripe Integration Status

## Free-service policy

Orchestrator's product features are free. Paid subscription checkout is disabled in both the UI and API: `POST /api/billing/checkout` returns HTTP 410 and does not call Stripe. Do not activate paid plans or enable live charges unless the product policy is explicitly changed later.

Stripe Tax remains disabled. No tax product, paid add-on, live charge, payout, refund, trade, or bank transfer is initiated by this integration.

## Retained Stripe capabilities

- Read-only Stripe account verification through the owner-protected balance endpoint.
- Signed webhook receiver at `POST /api/billing/webhook`, with compatibility path `POST /api/stripe/webhook`.
- Raw-body signature verification, 300-second timestamp tolerance, and constant-time HMAC comparison.
- Persistent event-ID de-duplication and retry handling in Supabase.
- Subscription-state and entitlement reconciliation for legacy/existing subscriptions only.
- Out-of-order subscription event protection using Stripe event creation timestamps.
- Refund, dispute, and early-fraud-warning events are retained for audit/review only. They do not trigger automatic refunds or entitlement revocation.
- Authenticated customer portal access may be used to manage/cancel a legacy subscription; new paid subscriptions cannot be created.

## Webhook events handled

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

## Existing Stripe endpoint

The connected Stripe account has an existing live endpoint:

```text
https://orchestrator2.vercel.app/api/stripe/webhook
```

The endpoint's configured event list has not yet been updated to include all events above. Update it only after the new code is deployed and verified, so Stripe does not send events to an old handler.

## Server-side environment

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never expose to the browser)
- `STRIPE_WEBHOOK_SECRET` (must match the endpoint's Stripe mode)
- `STRIPE_SECRET_KEY` (used only for canonical reconciliation of legacy subscription/invoice events and read-only verification where configured)
- Optional: `STRIPE_PORTAL_CONFIGURATION_ID`

The required production variable names were previously confirmed present in Vercel; secret values were not read or exposed. Preview does not yet have the full Stripe/Supabase server-side secret set. Legacy CAD Price ID variables may remain configured but are unused while checkout is disabled.

## Database

Migrations `20261217180415_stripe_webhook_delivery_audit.sql` and `20261217180734_stripe_risk_event_subscription_links.sql` are applied. The `stripe_webhook_events` ledger has RLS enabled and no client policies; only the server-side service role should write to it.

## Remaining verification

1. Deploy the reviewed branch through the user's release process.
2. Confirm the deployed read-only Stripe verification endpoint works with the configured server key.
3. Confirm the existing webhook endpoint reaches the new handler after deployment.
4. Update the existing endpoint's event subscriptions only after the route is live.
5. Send signed test events and verify accepted signatures, rejected invalid signatures, duplicate suppression, and retry behavior.
6. Confirm legacy subscription reconciliation is correct without enabling checkout or paid access.
7. Keep live charges and Stripe Tax disabled.

## Operational guardrails

- Webhook fulfillment is the source of truth; never grant access from a browser return URL.
- Failed webhook processing returns HTTP 500 so Stripe can retry.
- Successfully processed duplicate deliveries return HTTP 200 without reprocessing.
- Refund, dispute, and fraud events are audit-only.
- No automatic refunds, payouts, financial transfers, or brokerage orders are implemented.
