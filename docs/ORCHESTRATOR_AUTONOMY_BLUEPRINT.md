# Orchestrator Autonomy Platform Blueprint

## North star

Orchestrator is the operating system and shared control plane for the user's business and personal projects. CreatorOS, Business Empire, AI App Factory, Wealth Empire, and Property Empire remain distinct product workspaces. Orchestrator coordinates them through one identity, organization model, permissions, task system, approval inbox, policy engine, audit trail, and operating dashboard.

This document is an implementation blueprint, not a claim that the features below are already live.

## Product principles

1. One control plane, many workspaces. Preserve each product's domain data and UI while standardizing identity, organizations, permissions, jobs, approvals, integrations, telemetry, and audit.
2. Server-authoritative autonomy. Browser controls are requests, never authorization. Every job and external action is checked by backend policy at execution time.
3. Truthful status. Distinguish connected, configured, needs-auth, unavailable, unverified, simulated, and live. A saved credential alone is not proof of a working integration.
4. Human control for consequential actions. External writes, customer contact, publishing, money movement, billing changes, broker orders, destructive data operations, and production deploys require explicit approval.
5. Reversible first. Begin with read-only research, internal organization, drafts, reminders, reports, and reversible housekeeping.
6. Tenant isolation. Every organization-scoped query, job, approval, file, integration, and audit record must verify membership server-side.
7. Observable by design. Every run has an owner, trigger, policy decision, idempotency key, timestamps, result, and traceable provider reference.

## Core platform services

- Identity and tenancy: Better Auth session; organization membership and role checks; product-level entitlements.
- Agent registry: versioned agent definitions, capabilities, input/output schemas, allowed tools, and health.
- Policy engine: disabled / recommend-only / execute-approved / bounded-autonomy levels; allowlists, denylists, per-org quotas, spend caps, rate limits, and approval requirements.
- Workflow engine: durable jobs, scheduled triggers, leases, retry with backoff, idempotency, dead-letter queue, cancellation, and per-tenant concurrency limits.
- Approval service: immutable proposed action payload/hash, evidence, risk, estimated cost, expiry, approver, decision, and execution outcome. Approval must bind to the exact payload; edits invalidate approval.
- Integration broker: server-only credentials, least-privilege scopes, connection health checks, token rotation, provider rate limits, and normalized errors.
- Audit and observability: append-only audit events, structured logs without secrets, metrics, alerts, run traces, and retention/export.
- Memory and knowledge: organization-scoped facts with source, timestamp, confidence, access policy, and deletion lifecycle. Never use memory as a substitute for source-of-truth business records.
- Evaluation loop: task success criteria, regression tests, human feedback, failure clustering, and agent version rollbacks. Agents cannot change their own policies or evaluation thresholds.

## Autonomy levels

| Level | Allowed behavior | Not allowed |
|---|---|---|
| Disabled | No agent execution | All agent actions |
| Recommend-only | Read, analyze, score, summarize, draft, suggest | External writes |
| Execute-approved | Execute a specific unexpired, unchanged approved action | Expanding the approved payload |
| Bounded autonomy | Allowlisted, low-risk, reversible actions within quotas | Money movement, trading, cold outreach, publishing, billing changes, destructive operations, deployments |

Every agent and organization starts disabled. Enabling an agent requires an owner action and an audit event. High-risk actions remain approval-gated even if bounded autonomy is enabled for other actions.

## Initial agent portfolio

- Chief of Staff: daily briefing, priority conflicts, overdue work, cross-product handoffs.
- Research: source-linked market, competitor, product, and customer research.
- Sales Operations: CRM cleanup, deduplication, lead scoring with evidence, follow-up reminders, proposal drafts.
- Creator Operations: content research, briefs, scripts, calendars, performance summaries.
- App Factory: issue triage, test recommendations, build summaries, dependency/security reports.
- Finance Operations: reconciliations, cash-flow summaries, invoice matching, anomaly alerts; no transfers or trades.
- Property Operations: rent/lease/maintenance reminders and operational summaries; no binding commitments or payments.
- Wealth Research: portfolio summaries, watchlists, risk and allocation analysis; paper trading only until a separately reviewed broker integration exists.

## Required workflow lifecycle

1. Validate authenticated user and organization membership.
2. Validate agent status, version, requested capability, policy, budget, and quota.
3. Create an immutable run record and idempotency key.
4. Execute only a registered handler with bounded inputs and timeouts.
5. Before any external write, create an approval request or verify a matching unexpired approval for the exact action hash.
6. Re-check policy and kill switch immediately before the side effect.
7. Record provider response, outcome, and audit event; redact credentials and personal data from logs.
8. Retry only transient failures; never blindly retry non-idempotent writes.
9. Reconcile external state and alert on mismatch.
10. Surface the result and next recommended action to the dashboard.

## Governance and emergency controls

- Global pause and per-agent / per-integration kill switches.
- Organization-level daily/monthly spend and execution quotas.
- Per-provider and per-account rate limits.
- Maximum job runtime, retry count, payload size, and concurrency.
- Approval expiry and revocation.
- Secret rotation and integration disconnect.
- Data export and deletion workflows.
- Alert on repeated failures, anomalous spend, stale data, duplicate actions, and reconciliation drift.
- No agent may approve its own action, edit its own policy, raise its own budget, or disable audit logging.

## Product dashboard

The main Orchestrator home should provide:
- Command center: health, today's priorities, work completed, blocked tasks, spend and revenue only when reconciled.
- Agent control room: agents, autonomy level, permissions, quotas, last run, success/failure rate, pause controls.
- Approval inbox: action, target, rationale, source evidence, exact payload, risk, estimated cost, expiry, approve/reject.
- Workflow center: scheduled, running, retrying, failed, completed, and dead-lettered jobs.
- Integration center: provider, scopes, connection status, last verified sync, error state, reconnect/disconnect.
- Cross-product workspace: deep links and shared tasks across the five existing products.
- Memory and knowledge: source-backed facts, decisions, playbooks, and retention controls.
- Audit and evaluations: traceable history, quality metrics, regression outcomes, and model/agent version history.

## Delivery sequence and acceptance gates

### Phase 0 — Stabilize the foundation
- Make every app build and typecheck reproducibly from a clean checkout.
- Pin package manager/runtime versions and commit the lockfile.
- Add CI for each app, backend typecheck, migration validation, and security scanning.
- Correct deployment root-directory configuration without changing the user's deployment ownership.
- Acceptance: clean install, all builds green, no secrets in repo, preview build is reproducible.

### Phase 1 — Secure control plane
- Apply and verify the additive governance migration.
- Add organization membership/role checks to every organization-scoped route.
- Implement policy evaluation, immutable approvals, audit writes, and idempotency.
- Add tests for cross-tenant access denial, disabled agents, expired approvals, altered payloads, duplicate requests, and kill-switch behavior.
- Acceptance: no side effect can execute without backend policy authorization.

### Phase 2 — Durable workflow runtime
- Replace the noop-only dispatcher with a registered-handler model.
- Add leases, bounded retries/backoff, dead-letter queue, cancellation, quotas, and concurrency controls.
- Start with safe internal handlers: daily summaries, CRM deduplication, research briefs, and reminders.
- Acceptance: retry/replay tests prove no duplicate external action; failed jobs are visible and recoverable.

### Phase 3 — Connected business operations
- Add one provider at a time with explicit OAuth/API scopes, server-side secrets, health checks, and test fixtures.
- Automate internal CRM maintenance and draft generation first.
- Keep outbound messages, publishing, charges, refunds, and commitments approval-gated.
- Acceptance: end-to-end tests, provider reconciliation, consent/suppression checks, spend caps, and audit records.

### Phase 4 — Finance and wealth controls
- Build reconciled finance reporting and a paper-trading ledger before broker writes.
- For any future live trading, verify broker/account/jurisdiction support, risk limits, order impact, explicit order-level approval, idempotency, and order reconciliation.
- Acceptance: no live trade without a separately confirmed order; no leverage, borrowing, martingale, or automatic risk escalation.

### Phase 5 — Bounded autonomy and continuous improvement
- Enable only reversible, allowlisted tasks after measured success.
- Use evaluations and human feedback to improve prompts, tools, and workflows.
- Roll out per organization with quotas, monitoring, rollback, and a global pause.
- Acceptance: measurable reliability, recoverability, tenant isolation, and no policy bypass in red-team tests.

## Current verified gaps

- The scheduled Worker currently handles only noop; other job types are not implemented.
- The governance migration and schema exist on the feature branch, but this does not prove the migration has been applied to production.
- The Wealth Empire app is a read-only placeholder; no verified SnapTrade order adapter exists.
- Stripe subscriptions, signed webhook reconciliation, and paid entitlement enforcement are not complete.
- The latest recorded GitHub Actions run for the governance branch failed; its logs were not available through the current repository connection.
- A Vercel preview was skipped. No production deployment is asserted by this blueprint.

## Non-goals

- No promise of guaranteed revenue, investment returns, or a fixed wealth target.
- No autonomous trading, transfers, borrowing, leverage, or martingale strategies.
- No unsolicited bulk outreach or scraping of restricted sources.
- No autonomous production deploys, destructive migrations, or secret changes.
- No false connected/live/complete status for unverified integrations.
