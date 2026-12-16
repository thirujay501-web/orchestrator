# Shared billing model

Centralized subscription tiers and product-specific entitlement limits live in `src/plans.ts`.

The five live Orchestrator Pro subscriptions are CAD monthly:
- Creator Pro: 1499 cents
- Business Pro: 2499 cents
- Factory Pro: 3999 cents
- Wealth Pro: 1999 cents
- Property Pro: 2999 cents

These Pro amounts are synchronized with the active Stripe Price IDs created for Orchestrator. Team-tier amounts remain internal catalog values and are not published as Stripe prices. Free tiers are $0.

The billing webhook stores verified subscription state in Supabase. Entitlements must be checked server-side against that stored state; never trust a client-side plan selection as authorization. Do not enable live checkout until the webhook, service-role key, test cycle and deployment have all been verified.
