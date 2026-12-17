# Stripe Integration TODO

## Values to Replace

No sample-only placeholder values were found in the existing Checkout Session call.

The existing implementation reads these real values from server-side environment variables:
- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_CREATOR_PRO_CAD`
- `STRIPE_PRICE_BUSINESS_PRO_CAD`
- `STRIPE_PRICE_FACTORY_PRO_CAD`
- `STRIPE_PRICE_WEALTH_PRO_CAD`
- `STRIPE_PRICE_PROPERTY_PRO_CAD`
- Optional: `NEXT_PUBLIC_APP_URL` (otherwise the request origin is used)

Before testing, confirm that each required price variable contains a real Stripe Price ID for the same mode as `STRIPE_SECRET_KEY`. The current application intentionally keeps live charges disabled unless `STRIPE_LIVE_CHARGES_ENABLED=true`; do not enable that flag until live prices, legal/business settings, and fulfillment are verified.

## Configured Parameters

**File:** [apps/creator-os/app/api/billing/checkout/route.ts](apps/creator-os/app/api/billing/checkout/route.ts)

| Parameter | Configured value |
|---|---|
| ui_mode | hosted_page |
| mode | subscription (existing recurring-billing behavior) |
| billing_address_collection | auto |
| phone_number_collection[enabled] | true |
| automatic_tax[enabled] | false |
| allow_promotion_codes | true |
| payment_method_collection | always |
| submit_type | auto |
| saved_payment_method_options[payment_method_save] | enabled |
| integration_identifier | hosted_web_0001 |
| origin_context | web |

Existing application-owned parameters were preserved: dynamic CAD Price ID and quantity, success and cancel URLs, client reference ID, user/workspace/app metadata, and subscription metadata.

## Setup and Next Steps

1. Set `STRIPE_SECRET_KEY` and all required CAD Price ID variables in the Vercel environments where checkout will run. Keep secrets server-side; never expose the secret key in browser code.
2. For safe testing, use a Stripe test-mode secret key and test-mode Price IDs together. The application rejects mismatched key modes while live charges are disabled.
3. Confirm the hosted Checkout return URLs resolve to the intended Orchestrator deployment. Set `NEXT_PUBLIC_APP_URL` when a fixed canonical origin is required.
4. Deploy the updated branch and run a test-mode subscription checkout using a Stripe test card such as `4242 4242 4242 4242`, a future expiry date, and any CVC/postal code accepted by Stripe's test environment.
5. Verify the success and cancellation return paths, subscription creation, webhook delivery, and entitlement updates before enabling any live billing.
6. Confirm the Stripe webhook endpoint is registered and its signing secret is configured before relying on automatic subscription/entitlement updates.
7. The app currently calls Stripe's REST API directly; no Stripe SDK package/version is installed in this app. The requested `hosted_page` ui_mode value was applied as configured. Confirm it is supported by the Stripe API version/account configuration used for the deployment before enabling customer traffic.

## Flow Overview

An authenticated Orchestrator user selects a subscription product. The server validates the user's session and workspace, resolves the configured CAD Price ID, checks the Stripe key mode, creates a hosted Checkout Session, and returns the hosted URL for the client to open. Existing user, workspace, and product metadata are attached to the session and subscription.

## Resources

- [Stripe support](https://support.stripe.com)
- [Stripe documentation and MCP](https://docs.stripe.com/mcp)
- [Stripe test cards](https://docs.stripe.com/testing)
- [Stripe prices](https://dashboard.stripe.com/prices)
