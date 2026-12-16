# Orchestrator Universal OS Foundation

## Product decision

Orchestrator serves both individuals and businesses. Its three equal pillars are:

1. **Universal dashboard** — one configurable command centre across personal and business workspaces.
2. **AI operating assistant** — an assistant that can understand authorized workspace data, explain it, and prepare or execute approved actions.
3. **Automation and integrations** — event-driven workflows connecting Orchestrator modules and external services.

Product promise: **One platform. Every workspace. All your operations.**

## Product principles

- Personal use and business use are first-class. A person can have a private personal workspace and belong to one or more business workspaces.
- A workspace is the primary data boundary. Every customer-owned record, file, integration, automation, and audit event belongs to a workspace.
- Users only see workspaces and records they are authorized to access. Enforce authorization on the server for every read and write; hiding UI controls is not security.
- Modules are capabilities, not separate customer accounts or isolated products. Modules share identity, navigation, search, notifications, audit history, and design patterns.
- Customers can enable only the modules they need. Module visibility and entitlement must be enforced server-side as well as in the UI.
- Integrations are not considered connected until OAuth/API credentials and a successful health check are verified. ChatGPT connector access does not grant the Orchestrator website access.
- AI actions are permission-scoped, logged, and approval-gated for consequential external actions. Show a preview before sending, publishing, purchasing, deleting, or changing external data.
- Never display sample metrics as live data. Label demo, local-only, synchronized, and unavailable states accurately.
- Keep a free-first infrastructure path. Do not enable paid services, paid upgrades, or paid billing without explicit approval.

## Existing module concepts to preserve

The current dashboard concepts remain available as modules or system capabilities:

| Module | Core responsibility |
|---|---|
| Creator OS | Content ideas, sponsorships, growth tasks |
| Video Studio | Video production queue and publishing preparation |
| Social Manager | Social planning, drafts, and campaign operations |
| Business Empire | Leads, customers, quotes, jobs, and business operations |
| Wealth Empire | Read-only holdings, watchlists, and research |
| Property Empire | Properties, units, tenants, rent, and maintenance |
| Airbnb Host OS | Listings, stays, and hosting operations |
| Turo Fleet | Vehicles, trips, maintenance, and fleet operations |
| AI App Factory | App ideas, product briefs, and build milestones |
| Automations | Workflow design, runs, retries, and audit history |
| Integrations | Provider connections, scopes, health, and sync status |

Overview, global search, notifications, workspace settings, billing, team administration, and security are platform-level capabilities rather than additional business modules. Preserve the existing mobile/desktop dashboard layout and the original visual-reference checklist: workspace header; records/modules/backup summary cards; two-column module grid; truthful Integrations statuses; and a Recent activity empty state.

## Workspace model

Use a single multi-tenant model rather than separate databases or logins for each module.

- **User** — one identity and authentication profile.
- **Workspace** — a personal or business container, with name, type, owner, settings, and lifecycle state.
- **Membership** — user-to-workspace relationship with role and status.
- **Module installation** — enabled module keys and workspace-level configuration.
- **Record** — module-owned data with a required workspace ID and stable owner/audit metadata.
- **Integration connection** — workspace-scoped provider, granted scopes, encrypted credentials, status, and last successful sync.
- **Automation definition/run** — workspace-scoped trigger, action steps, approval policy, execution state, retries, and idempotency.
- **File object** — private storage object namespaced by workspace and authorized access policy.
- **Audit event** — actor, workspace, action, target, timestamp, and safe metadata.
- **Entitlement** — plan and feature limits enforced by server-side policy. Billing is not active until checkout, signed webhooks, reconciliation, and access enforcement are implemented.

A personal workspace is a workspace with type `personal` and a single owner by default. Business workspaces use type `business` and support invited members. Do not infer personal/business boundaries from email domains.

## Universal navigation and experience

1. Workspace switcher with personal and business workspaces.
2. Universal overview with cross-module tasks, activity, and health summaries.
3. Module launcher with enabled/available states and search.
4. Global search scoped to the selected workspace and the user's permissions.
5. AI assistant with current workspace context and explicit action confirmations.
6. Automation centre with drafts, approvals, run history, retries, and failures.
7. Integrations centre with OAuth setup, scopes, connection health, and sync history.
8. Settings for profile, workspace, team, security, data export, and deletion.

Responsive behavior: desktop uses a persistent navigation rail and two-column content where appropriate; mobile uses a compact header and slide-out navigation. All workflows must remain usable by keyboard and screen readers.

## AI and automation safety contract

- The assistant may summarize, search, classify, draft, and recommend using data the current user can access.
- Read-only external integrations stay read-only until a provider's write scopes, terms, and approval UX are implemented.
- External writes require a clear action preview, target, and explicit user confirmation. Destructive or financial actions require stronger confirmation.
- Every run records the initiating user, workspace, action, input references, status, and result without logging secrets.
- Use idempotency keys, bounded retries, backoff, dead-letter handling, and operator replay for jobs.
- If a handler or integration is missing, show the action as unavailable or queued with a truthful reason. Never label a planned workflow as running.

## Current repository reality (verified from main)

- The main dashboard is `apps/creator-os` and currently stores module records in browser localStorage.
- The navigation currently contains ten operational module workspaces plus Integrations and Settings. Preserve these concepts and reconcile the original 11-item reference without reintroducing eBay functionality.
- The dashboard does not currently provide account sign-in or verified cloud sync.
- The repository contains a Neon + Better Auth + Cloudflare Worker/R2 backend implementation and Drizzle schema artifacts, but the dashboard is not yet wired to authenticated CRUD.
- The Worker currently exposes health, Better Auth routes, a minimal authenticated identity endpoint, private file upload/download, and a scheduled queue dispatcher. Only the `noop` job handler is implemented.
- Supabase artifacts also exist. They are legacy/unverified and must not be treated as a second live source of truth. Preserve their project, migrations, buckets, and data until any migration/cutover is explicitly verified.
- Stripe, customer-facing OAuth integrations, product-specific cloud CRUD, backup restoration, export/deletion, monitoring, and end-to-end launch checks are not complete.

## Delivery plan and acceptance criteria

### Phase 0 — protect the existing product
- Keep the existing `thirujay501-web/orchestrator` repository, `main` branch, Vercel project `orchestrator2`, and current Hobby/free-first constraints.
- Work on feature branches and use pull requests. Do not create a duplicate Vercel project or switch to a paid plan.
- Confirm the current deployment and build configuration before changing app routing or monorepo settings.

### Phase 1 — shared identity and workspace foundation
- Finalize the workspace schema and migration plan, including personal/business workspace types and membership roles.
- Complete Better Auth configuration, trusted origins, secure cookies, rate limits, password reset, and production secrets.
- Implement authenticated workspace create/list/switch/invite flows.
- Add server-side workspace membership checks and tests for cross-workspace access denial.
- Acceptance: a user can create a personal workspace and a business workspace, switch between them, and cannot read another workspace's records by changing an ID.

### Phase 2 — cloud records and file safety
- Add typed CRUD APIs for the core shared record patterns and module-specific records.
- Migrate local browser records only after sign-in, with a preview, conflict handling, and a recoverable export.
- Enforce workspace ownership for R2 uploads/downloads; validate content types and sizes.
- Implement backup scheduling, retention, restore drills, and visible backup timestamps.
- Acceptance: data survives a new device/browser session; restore tests pass; no local-only data is mislabeled as cloud-synced.

### Phase 3 — universal dashboard
- Add workspace switcher, personal/business onboarding, module enablement, global search, notifications, activity, and platform settings.
- Preserve all module concepts and the visual reference while replacing placeholder counts/statuses with real server-derived data.
- Acceptance: mobile and desktop flows work; empty, loading, error, local-only, and synced states are distinct and truthful.

### Phase 4 — AI and automation
- Add workspace-scoped AI context retrieval with permission filtering.
- Add tool registry, action previews, confirmation gates, audit logs, idempotent jobs, retries, dead-letter handling, and operator replay.
- Register external action handlers only after the provider connection and scopes are verified.
- Acceptance: no cross-workspace data leakage; no external write occurs without the required approval; failed jobs are visible and recoverable.

### Phase 5 — integrations and SaaS readiness
- Implement customer-owned OAuth/API connections, encrypted token storage, scopes, revocation, sync health, and provider-compliant actions.
- Implement billing only after signed webhook verification, idempotency, reconciliation, and server-side entitlement checks.
- Complete monitoring, incident response, privacy notices, Canadian privacy/legal review, data export/deletion, and security testing.
- Acceptance: subscription state cannot be forged in the browser; customers can export/delete data; integration health is evidence-based; launch checklist passes.

## Explicit non-goals until separately approved

- No paid infrastructure upgrades or paid subscriptions.
- No production customer billing until entitlement enforcement is complete.
- No automatic trading, payments, bookings, publishing, customer messaging, or destructive third-party actions without supported APIs and explicit approvals.
- No claim that ChatGPT-connected plugins are automatically connected to the customer-facing Orchestrator application.
