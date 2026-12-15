# Shared billing model

Centralized subscription tiers and product-specific entitlement limits live in `src/plans.ts`. Proposed amounts are CAD cents and require validation. Configure Stripe Products/Prices per environment, signed webhooks, idempotent event processing, customer portal and database reconciliation before enabling paid access. Never trust a client-side plan selection as authorization.
