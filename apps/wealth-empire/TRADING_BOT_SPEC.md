# Wealth Empire Trading Bot — safe integration specification

## Status
A first server-side profit-allocation ledger is implemented on the governance feature branch. It accepts owner/admin-submitted realized CAD profit records, applies a tax reserve first, then splits the remainder 50/50 between reinvestment and a pending BMO withdrawal balance. Records are idempotent per organization/broker/event. This is accounting scaffolding only: it does not verify broker statements, execute trades, connect to SnapTrade, approve withdrawals, or transfer money. The database migration must be applied before using the endpoints. No live broker integration or bank-transfer service is implemented.

## Product behavior
Add a Trading Bot workspace inside Wealth Empire with:
- Account connection status and last successful sync, clearly distinguishing read-only portfolio sync from trading authorization.
- Watchlists, market data timestamps, strategy configuration, signals with evidence, paper-trading positions, order ledger, realized/unrealized P&L and CAD reporting.
- Compounding setting that reinvests only realized net profits in the paper ledger; it must never imply guaranteed returns.
- Governance queue showing every proposed order, rationale, estimated fees, maximum loss, position size, expiry, and approval status.
- Kill switch, pause-all, per-symbol limits, daily loss limit, maximum open exposure, and immutable audit log.

## Rollout stages
1. Read-only: sync accounts/positions and display timestamps/coverage. No broker writes.
2. Paper trading: simulate fills with fees/slippage assumptions and reconcile every position against the paper ledger.
3. Shadow mode: generate live signals and simulated orders without submitting broker orders.
4. Limited live pilot: only after broker explicitly supports order placement, required scopes are granted, adapter is implemented and tested, and user separately approves each order. Never enable live execution from an AI-generated strategy alone.

## CAD $100 capital rules
- Treat CAD $100 as a hard maximum deposit/allocation for the pilot, not as a return promise.
- No borrowing, margin, leverage, options, short selling, derivatives, martingale, or automatic doubling of position risk.
- Compounding may use only realized net profits after fees, FX, and taxes are accounted for; principal allocation remains capped at CAD $100 unless the owner explicitly changes it.
- Use fractional sizing only if the broker supports it and the minimum order/fees make it viable.
- Halt new orders on stale prices, missing market data, broker/API errors, reconciliation mismatch, daily loss limit, or kill-switch activation.
- Enforce limits server-side; frontend settings are display only.
- Never let an agent alter its own policy, limits, or approval requirement.

## Strategy validation
- Start with paper-only, simple transparent rules; no black-box autonomous strategy at launch.
- Backtest using survivorship-bias-aware data and realistic fees, slippage, FX, and corporate actions.
- Track out-of-sample results, drawdown, turnover, win/loss distribution, and benchmark comparison.
- Display that simulated/backtested performance does not predict future results.

## SnapTrade integration requirements
Before implementation, confirm the actual SnapTrade product/API plan supports the user's broker connections and order placement for each account and jurisdiction. Read-only account sync does not imply trading capability. Use official SnapTrade docs and their current SDK/API schema; do not invent endpoints.
- Store client credentials and user secret only in server-side secret storage; never expose them to browser code or logs.
- Use explicit account-level authorization and scopes.
- Validate account, instrument, currency, trading session, order type, quantity, buying power, and broker response.
- Require explicit user approval per live order in the initial live pilot.
- Persist broker order IDs and idempotency keys; reconcile submitted, partially filled, filled, rejected, and cancelled states.
- Do not assume Wealthsimple or moomoo support identical order types, fractional shares, or API trading in Canada; verify per broker/account.

## Required implementation before live trading
- Server-side broker adapter and authenticated organization ownership checks.
- Secret management and key rotation.
- Policy engine, order approval service, risk checks and idempotency.
- Market-data provider with timestamp/staleness detection.
- Paper ledger and broker reconciliation.
- Unit, integration, failure-mode and security tests.
- Monitoring, alerts, kill switch and manual recovery procedure.
- User-facing risk disclosure and explicit opt-in for each live account.

## Implemented profit allocation API (feature branch)
- `GET /api/wealth/profit-allocations?organizationId=<uuid>`: owner/admin-only ledger and totals.
- `POST /api/wealth/profit-allocations`: owner/admin-only manual broker report. JSON fields: `organizationId`, `broker` (`wealthsimple` or `moomoo`), `externalEventId`, `realizedNetProfitCents`, and optional `taxReserveCents`.
- Currency is CAD only. All amounts are integer cents. The tax reserve is deducted first; the remaining amount is split 50/50, with any odd cent assigned to the BMO pending side.
- Duplicate organization/broker/event submissions are idempotent. The source is marked `manual_broker_report`; these values are not broker-verified.
- The BMO amount remains `pending_bmo_approval`. There is intentionally no transfer endpoint or broker-order endpoint.
- Apply `packages/backend/migrations/0003_wealth_profit_allocations.sql` before using the API. The endpoint is not active until the feature branch is merged/deployed and the migration is applied to the intended database.
