# Orchestrator Master Consolidation Specification

Updated: 2026-12-17

This document consolidates the product requirements gathered from the Orchestrator project discussions and the current `wealth-paper-bot` branch. It is a requirements and acceptance-test source of truth, not a claim that every item is implemented or deployed.

## Product and access policy

- Orchestrator is a unified workspace with the 11 original dashboard modules: Creator OS, Video Studio, Social Manager, Business Empire, Wealth Empire, Property Empire, Airbnb Host OS, Turo Fleet, AI App Factory, Automations, and Integrations. Preserve the newer Guides & Intelligence, Market Research Lab, HR Essay Studio, AI Assistant, and Settings capabilities.
- Enforce the user's stated plan rule: paid plans and above only (Pro and higher). Do not expose premium functionality to free users. Entitlements must be checked server-side, not inferred from a client-side label or browser redirect.
- Keep the CEO review feature excluded.
- Maintain polished, responsive mobile and desktop layouts.
- Dashboard health, module counts, backups, integration status, and activity must reflect verified database/provider state. Never use hard-coded success, fake latency, simulated market ticks, or user-entered connection statuses as proof of connectivity.

## Wealth Empire: brokerage, research, and portfolio

### Accounts and permissions
- Support the user's non-registered investment accounts at Wealthsimple and moomoo through the supported SnapTrade connection flow.
- Preserve per-user ownership, account identity, institution, account type, original currency, provider status, and last-successful-sync timestamp.
- Treat broker permissions as read-only unless a provider authorization explicitly grants the required trading scope. The Orchestrator's own broker authorization is separate from any ChatGPT connector authorization.
- A broker is connected only after its authorization and a fresh account/portfolio read succeed. Show pending, expired, read-only, and failed states honestly.

### Research and investment assistant
- Provide an AI investing copilot that helps compare candidates, inspect source-dated quotes and fundamentals, explain risks, evaluate portfolio fit, and prepare a decision checklist.
- Include live or clearly freshness-labelled market data, automated market scanning, opportunity ranking, watchlists, and broader historical backtests across different market regimes.
- Store scan inputs, source/provider, retrieval time, coverage limits, scoring components, assumptions, and backtest methodology. Never present an opportunity score as a probability of profit or a guarantee.
- Prevent fabricated live prices and unsupported claims of positive or guaranteed returns. A risk-aware assistant must be allowed to say “no trade” when evidence is insufficient.
- Distinguish paper trading from live orders. Paper results must include fees, spread/slippage assumptions, currency conversion, and timestamped fills; historical tests must avoid look-ahead and survivorship bias where data permits.

### Order safety and profit allocation
- Keep order execution disabled until broker trading authorization, account type, settled buying power, order preview, explicit confirmation, reconciliation, and audit logging all pass verification.
- If enabled, require a single-use, expiring order preview and a separate user confirmation. Never auto-retry an uncertain broker submission.
- User's target rule for a non-registered account: allocate 50% of realized net profits to reinvestment in trading capital and reserve 50% for withdrawal to the user's BMO account.
- Define realized net profit only after cost basis, fees, commissions, FX, and applicable tax reserve/adjustments are accounted for. Track unsettled proceeds separately. Never treat unrealized gains or deposits as profit.
- Record the 50/50 allocation in an auditable ledger. A BMO transfer is not complete until a supported transfer rail, verified destination ownership, explicit authorization, and provider confirmation exist. Until then, show the 50% as “reserved for BMO withdrawal,” not as transferred.
- No guarantee of net-positive trading or positive returns.

## Cloud, identity, data, and backup

- Provide reliable sign-in, sign-out, email verification/magic-link or password flows, session refresh, password recovery, and clear error states.
- Preserve existing user data during any Supabase/Neon migration. Do not run two databases as competing sources of truth.
- The current repository README describes Neon + Better Auth + Cloudflare Worker + R2 as the intended shared backend, while the app still uses Supabase for sign-in and cloud records. Resolve this split explicitly before migration; prove which system is authoritative for each data type.
- Enforce user-scoped authorization and row-level access on every API and storage operation. Keep service-role keys, broker tokens, Stripe secrets, and encryption keys server-side.
- Implement verified backups, restore tests, export and deletion workflows, data retention rules, and visible backup timestamps.
- Large internal storage must have quotas, object metadata, ownership checks, retention, upload/download validation, and restore verification; do not advertise unlimited or durable storage without measured capacity.

## Integrations

- SnapTrade: hosted brokerage authorization, account/position/balance sync, freshness metadata, and explicit trading-scope reporting.
- ValuEdge: separate Orchestrator OAuth/PKCE authorization for market-data and trading resources where supported; encrypted refresh-token storage and rotation. Research/MCP access does not itself place broker orders. Verify provider plan limits and private account permissions before enabling private portfolio or backtest features.
- BMO: withdrawal destination/transfer integration only if an authorized supported API or transfer provider is available. Otherwise provide an auditable withdrawal-reserve workflow and user-directed manual transfer instructions.
- Stripe: preserve the existing intended paid checkout and subscription entitlement workflow, including the existing Canadian/BC tax handling where supported by the configured Stripe account. Do not make Stripe Tax premium functionality a prerequisite if the current integration does not include it. Verify checkout, signed webhooks, duplicate handling, billing portal, cancellation, refunds/disputes audit, and server-side Pro+ entitlements before launch. Do not silently disable paid checkout or tax behavior as a “free service” policy change.
- Creator/social integrations: distinguish ChatGPT/vidIQ account access from website OAuth. Only claim website publishing or analytics when the website has its own valid provider authorization.
- Apollo: read-only prospect search and explicit manual CRM save; no automatic outreach.
- OpusClip: respect current plan/API availability; do not claim API integration if MCP/API access is unavailable.
- Airbnb and Turo: manual trackers unless and until supported provider APIs are authorized and tested.
- Vercel AI Gateway: report the configured model, spend cap, and live request health accurately; no hidden paid model fallback.

## Workspace modules and operations

- Creator OS: content ideas, scripts, sponsorship pipeline, campaigns, growth tasks, and performance reporting where real source data exists.
- Video Studio: concept-to-upload queue, editing notes, clips, and production status.
- Social Manager: draft, calendar, approvals, and publishing only with valid website-side scopes.
- Business Empire: CRM, leads, customers, pipeline, follow-ups, quotes, invoices, and business operations.
- Wealth Empire: portfolio, research, investing copilot, scan, paper-trading, and risk controls.
- Property Empire: properties, units, leases, tenants, rent, maintenance, and deal analysis.
- Airbnb Host OS: listings, reservations, guest stays, and turnover tasks (manual unless API authorized).
- Turo Fleet: vehicles, trips, maintenance, and income tracking (manual unless API authorized).
- AI App Factory: app ideas, briefs, milestones, build progress, and deployment status.
- Automations: durable scheduled jobs with registered handlers, retries, idempotency, and execution history. A queued/noop job is not a completed automation.
- Integrations: provider-specific connection state, scopes, last check, last successful sync, and actionable errors.
- Preserve Guides & Intelligence, Market Research Lab, HR Essay Studio, AI Assistant, and Settings.

## Dashboard and observability

- Workspace header and account/workspace switcher.
- Summary cards for records, active modules, and last verified backup.
- Two-column module grid on desktop with responsive mobile behavior.
- Integrations section with truthful per-provider statuses.
- Recent activity with a genuine empty state when there are no events.
- Health checks must test the actual dependency (database query, auth/session, storage, provider API, queue, or webhook delivery) and show timestamp and result. A configured environment variable is not proof of a healthy integration.

## Deployment and release gates

- GitHub is the source of truth. Use reviewed changes, passing typecheck/build/tests, and the existing Vercel-linked project.
- Deploy from the agreed production branch only after preview verification. Preserve existing release timing/usage constraints and do not claim a deployment succeeded until Vercel reports READY and required checks pass.
- Verify the deployed URL, sign-in, user-scoped persistence across sessions/devices, backup/restore, module CRUD, provider sync, AI generation, Stripe webhooks/entitlements, and responsive layouts.
- The latest inspected preview deployment on 2026-12-17 was READY but its checks conclusion was FAILED. READY alone is not a passing release gate.

## Current branch observations (not a full production audit)

- The inspected branch is `wealth-paper-bot` in `thirujay501-web/orchestrator`.
- The dashboard includes the 11 original modules plus additional workspace modules.
- The frontend contains a Gemini 2.5 Flash Lite assistant through Vercel AI Gateway; its own UI says it cannot read private workspace records or execute external actions.
- The current stock research page is primarily a manual thesis/comparison desk and explicitly says it is not a live quote terminal.
- The integrations UI reports SnapTrade/ValuEdge as unverified, Stripe new checkout and Stripe Tax as disabled, and several provider website authorizations as separate or pending.
- The backend README describes SnapTrade account sync and a constrained explicit-confirmation order flow, ValuEdge OAuth/market-data scanning and a scheduled scan. These are implementation descriptions, not proof of deployed credentials, provider consent, successful sync, or production operation.
- The root README describes Neon/Better Auth/Cloudflare as the intended backend, while frontend integration copy still describes Supabase as the sign-in/cloud-records provider. Resolve this architecture and verify it before calling cloud sync complete.
- The checked Stripe status document says checkout and Stripe Tax are disabled, which conflicts with the user's requested retained paid checkout/Canadian tax behavior. Reconcile the implementation and configuration deliberately; do not silently choose the disabled state.
- The latest preview deployment inspected for this branch was READY, but deployment checks were FAILED. Do not describe the current branch as release-ready.

## Acceptance checklist

1. Pro+ entitlements enforced on the server and tested against Free, Pro, and higher tiers.
2. Sign-in, email verification/recovery, session refresh, and cloud persistence tested across devices.
3. One authoritative database selected; migrations reviewed, applied, backed up, and restored in a test.
4. SnapTrade Wealthsimple and moomoo authorization and fresh non-registered account sync independently verified.
5. ValuEdge market-data and (if required) trading OAuth grants independently verified; source dates and plan limits visible.
6. Quote/scanner ranking and historical backtests tested with documented data coverage, fees, FX, and anti-bias controls.
7. Paper-trading ledger reconciles; 50/50 realized-net-profit allocation tested with unsettled cash, fees, FX, and tax-reserve cases.
8. BMO withdrawal reserve clearly distinguished from a completed bank transfer; any transfer path requires explicit confirmation and provider receipt.
9. Live orders remain disabled until all broker and account safety gates are verified; test order preview/confirmation/reconciliation without risking funds.
10. Stripe paid checkout, Canadian/BC tax handling, signed webhooks, billing portal, cancellation, and Pro+ entitlements tested without relying on unavailable premium Stripe Tax features.
11. Integration statuses derive from live checks and real provider sync metadata.
12. All 11 core modules and retained additional modules pass CRUD, authorization, mobile/desktop, and regression tests.
13. Scheduled automation handlers, retries, idempotency, monitoring, and activity logs are verified.
14. Vercel production deployment is READY with successful required checks and a verified post-deploy smoke test.
