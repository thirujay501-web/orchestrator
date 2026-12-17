# Governance-first Autopilot

## Product promise
Orchestrator should perform repeatable, low-risk internal work automatically and present the owner with a concise governance queue. It must never claim a workflow is live until the provider connection, permission scope, handler, and end-to-end test are verified.

## Existing product suite
Preserve CreatorOS AI, Business Empire AI, AI App Factory, Wealth Empire AI, and Property Empire AI, plus the existing workspace modules. The shared control plane is additive; it does not replace product data stores or the existing navigation.

## Autonomy levels
- `disabled`: no agent execution.
- `recommend_only`: research, summarize, score, and draft; no external side effects.
- `execute_approved`: execute only an action with a current, explicit approval.
- `bounded_autonomy`: execute only allowlisted, reversible, low-risk actions within organization budgets and rate limits.

Every agent is disabled by default. A policy must be explicitly configured per organization and agent. The backend is the authority; browser toggles are not authorization.

## Default agent boundaries
| Agent | Safe autonomous work | Approval required |
|---|---|---|
| CEO / operations | KPI summaries, exception detection, task suggestions | Changing policies, deleting data, commitments |
| Market research | Public-source research, competitor summaries, lead scoring | Paid data purchases, claims without evidence |
| Sales | CRM deduplication, qualification, proposal drafts, follow-up reminders | Sending cold outreach, bulk messages, discounts, contracts |
| Marketing / creator | Content briefs, draft copy, calendars, analytics summaries | Publishing, paid promotion, use of third-party IP |
| Customer success | Usage monitoring, support triage, response drafts | Refunds, account suspension, binding promises |
| Finance | Reconciliation reports, forecasts, variance alerts | Transfers, refunds, charges, investment orders |
| Property / fleet | Maintenance reminders, occupancy and cost summaries | Bookings, leases, payments, safety-critical dispatch |
| App factory | Issue triage, test suggestions, build reports | Production deployment, secret changes, destructive migrations |

## Financial guardrails
- The requested CAD $100 is a hard experimental allocation, not a return target or a promise.
- Wealth Empire remains research/read-only by default. Paper trading is the first validation mode.
- No leverage, margin, options, short selling, borrowing, automated martingale/doubling, or transfers.
- No live order placement until a broker-specific adapter, legal/terms review, risk controls, reconciliation, and explicit per-order approval are implemented and tested.
- A hard stop must disable trading workflows immediately. Never let an AI agent increase its own risk limits.
- Never represent a speculative return as guaranteed. The system cannot target or promise CAD $1 billion in one month.

## Sales and customer acquisition guardrails
- Start with a narrow, measurable offer and a verified customer segment.
- Automate public research, deduplication, scoring, CRM updates, draft proposals, reminders, and funnel reporting.
- Before any outbound email, verify the contact source, applicable consent/legal basis, suppression list, sender identity, unsubscribe handling, and provider rules. Require owner approval until compliance and deliverability controls are tested.
- Do not scrape restricted sources, fabricate personalization, or send bulk unsolicited messages.
- No paid ads, paid data, subscriptions, purchases, or API spend beyond configured server-side budgets.

## Governance dashboard requirements
1. **Today:** cash/revenue only when reconciled; leads, pipeline, customer activity, failed jobs, spend and AI usage.
2. **Approval inbox:** action, reason, evidence, target, risk, cost, expiry, approve/reject, and post-execution result.
3. **Agent control:** enable/disable, autonomy level, allowed actions, spend caps, last run, success rate and kill switch.
4. **Sales pipeline:** source, fit score, evidence, contact basis, do-not-contact status, draft and conversion events.
5. **Audit trail:** actor, action, timestamp, resource, outcome and traceable provider reference.
6. **Integrations:** truthful connected / configured / needs-auth / unavailable / unverified states with last successful check.
7. **Exceptions:** failed jobs, retries, expired approvals, spend cap events and provider outages.

## Required implementation order
1. Apply the additive governance migration and test rollback/restore.
2. Add authenticated organization-membership checks to every control-plane endpoint.
3. Implement policy evaluation, approval creation/decision, idempotency and append-only audit writes.
4. Add a safe scheduler with per-organization quotas, retry/backoff, dead-letter handling and kill switch.
5. Implement one handler at a time, starting with internal research and CRM housekeeping.
6. Implement sales draft generation and owner-approved sending only after compliance controls.
7. Implement Stripe subscriptions and signed webhook reconciliation before paid entitlements.
8. Add paper-trading ledger and simulated execution before any broker write adapter.
9. Build the governance UI and end-to-end tests.
10. Enable bounded autonomy gradually after observed success and restore tests.

## Launch truth
The current backend documentation says the scheduled worker only handles `noop`; other job types retry because no handlers are registered. The subscription catalog is proposed pricing, not live Stripe products. This branch adds database foundations only; it does not activate agents, send email, charge customers, trade, or deploy production.
