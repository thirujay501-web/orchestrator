# Orchestrator: $100M Company Operating Plan

**Status:** Founder operating plan, December 15, 2026  
**Primary objective:** Build Orchestrator into a durable, recurring-revenue SaaS company. The $100M figure is a long-term ambition, not a forecast or guarantee. The first objective is a useful product that customers pay for and continue using.

## 1. Company thesis

Orchestrator should become the operating system for small, creator-led businesses and lean agencies that currently coordinate work across disconnected apps. The product should make it easy to see customers, content, sales activity, workflows and business performance in one place.

Do not launch five disconnected products at once. Start with one coherent platform and one narrow customer problem, then expand the product suite as retention and demand are proven.

### Initial customer hypothesis
- Creator-led businesses, solo operators and small agencies (1–20 people).
- They manage leads, client work, content, social channels and reporting across several tools.
- They need a simple dashboard and dependable automations more than a large collection of AI buttons.
- Validate this hypothesis with interviews, landing-page conversion and paid pilots before treating it as established market fit.

### Initial promise
"One command centre to organize your business and automate repeatable work across the tools you already use."

Avoid claims such as guaranteed revenue, guaranteed growth, fully autonomous business operation or integrations that have not passed end-to-end tests.

## 2. Product sequence

### Phase 0 — Make the foundation trustworthy
1. Choose Neon + Better Auth + Cloudflare Worker + R2 as the canonical backend in this repository.
2. Resolve conflicting Supabase documentation/configuration without deleting the existing Supabase project or data.
3. Confirm schema migrations, authentication, session handling, CORS, private file access and scheduled-job processing.
4. Add health checks, structured logs, error reporting, backup/restore checks and a production readiness checklist.
5. Make GitHub the source of truth; deploy only after build and smoke tests pass.

### Phase 1 — One sellable Orchestrator product
1. Create one onboarding flow and one workspace.
2. Build real, authenticated CRUD for contacts, organizations, projects, tasks and notes.
3. Add a lightweight workflow builder with triggers, conditions, actions, retries and run history.
4. Add a central integrations page that clearly distinguishes connected, setup-required and unavailable.
5. Add usage limits and a plan/entitlement model before billing.
6. Build customer support, export and account deletion workflows.

### Phase 2 — Validate and sell
1. Interview 20 target customers and record their current tools, repeated work and willingness to pay.
2. Recruit 5 design partners; solve one repeated workflow for each.
3. Launch a waitlist and a short product demo.
4. Convert the first design partners to paid pilots only after value is demonstrated.
5. Track activation, weekly active workspaces, automation success, support burden, churn and expansion.
6. Improve onboarding and reliability before increasing acquisition spend.

### Phase 3 — Expand carefully
- Add Creator OS workflows after validating creator demand.
- Add Business Empire CRM and sales workflows next.
- Add AI App Factory when there is evidence customers want app/project operations.
- Keep Wealth Empire read-only and source-attributed.
- Add Property Empire only after privacy, permissions and tenant-data safeguards are complete.

## 3. Revenue model hypotheses

Use a free tier to make the product easy to try. Test willingness to pay rather than treating these as final prices.

| Tier hypothesis | Intended customer | Possible packaging |
|---|---|---|
| Free | Individual evaluating the product | One workspace, limited records and monthly automation runs |
| Solo | Independent operator | More records, integrations and runs |
| Pro | Creator or small business | Multi-workflow automation, reporting and premium connectors |
| Team | Small agency | Seats, shared workspace, roles and audit history |
| Business | Larger operator | Higher limits, admin controls and support |

Price, usage limits and packaging must be tested with customers. Do not introduce paid infrastructure until it is justified by revenue or a demonstrated reliability need.

## 4. Go-to-market system

### Acquisition
- Publish practical demos showing one workflow solved end to end.
- Use YouTube/short-form content to explain business automation, not generic AI hype.
- Build targeted prospect lists in Apollo only for relevant, compliant B2B outreach.
- Use a simple landing page, waitlist and product demo.
- Ask design partners for referrals after they achieve a measurable result.

### Sales
- Lead with a workflow audit and a specific outcome.
- Offer a short guided pilot with clear success criteria.
- Keep outreach personalized, lawful and low-volume; respect consent, opt-outs and provider rules.
- Draft customer emails for founder review before sending until deliverability and compliance are proven.

### Retention
- Onboard users to one successful workflow in their first session.
- Show successful runs, failures, time saved only when measured, and next recommended setup.
- Notify users about failed jobs and make replay/cancellation understandable.
- Ask for feedback after meaningful milestones.

## 5. Connected tools: what they can and cannot do

The founder's ChatGPT-connected tools can help run internal operations. They do not automatically become integrations inside the Orchestrator SaaS product. Customer-facing connectors need their own provider-approved OAuth/API implementation, scopes, token storage, consent screens and error handling.

| Tool | Internal founder workflow | Product integration requirement |
|---|---|---|
| GitHub | Source control, issues, commits and deployment checks | GitHub OAuth/App, repository scopes and webhook verification |
| Replit | Prototype and inspect app projects when an app is accessible | Replit-supported API or user-authorized connection; verify current availability |
| Apollo | Research target accounts and prepare prospecting | Apollo API/approved connection, lawful-use and credit controls |
| vidIQ | Research content topics, titles and channel performance | Separate YouTube/vidIQ authorization and permitted data access |
| OpusClip | Prepare and repurpose founder video content | Separate customer authorization/API access where available |
| Canva | Create marketing assets and templates | Canva OAuth/API and asset permissions |
| Windsor.ai / eBay | Analyze connected seller data; draft listing improvements | Seller OAuth/API, account-level authorization and explicit approval for listing changes |
| Broker Sync | Read saved portfolio information for founder reporting | Separate broker/provider authorization; keep customer portfolio data private and read-only initially |
| Gmail | Find messages and prepare customer follow-ups | Google OAuth, least-privilege scopes and user approval before sending |
| Automations | Run scheduled internal research and founder briefings | Product's own queue, scheduler, job handlers, monitoring and customer-configurable permissions |

Never store ChatGPT connector credentials or ask customers to paste API secrets into support chats. Use OAuth where possible and encrypted server-side secrets otherwise.

## 6. Operating dashboard metrics

Track only measured values. Do not seed fake revenue, user counts, leads, savings or conversion rates.

### Product
- New signups and activated workspaces
- Time to first successful workflow
- Weekly and monthly active workspaces
- Workflow runs, success rate, retries and failure rate
- Integrations connected and healthy
- Support tickets per active workspace

### Commercial
- Qualified leads and discovery calls
- Design partners and paid pilots
- Trial-to-paid conversion
- Monthly recurring revenue (MRR) and annual recurring revenue (ARR)
- Gross margin, customer acquisition cost (CAC) and payback period
- Logo churn, revenue churn and net revenue retention

### Reliability
- API availability and latency
- Database/storage errors
- Queue age and dead-letter count
- Backup and restore verification
- Security incidents and unresolved high-severity bugs

## 7. Automation policy

Automate research, analysis, reporting, reminders, draft generation and safe internal organization first.

Require explicit human approval before:
- Sending outbound messages or bulk email.
- Publishing public content.
- Changing eBay listings, prices, quantities or ad budgets.
- Spending money, starting subscriptions or purchasing services.
- Trading, transferring funds or changing brokerage settings.
- Deleting customer data or changing production infrastructure.

Every production job needs an owner, idempotency key, audit trail, retry policy, timeout, visible status and a way to stop/replay it. Never mark an action complete unless the provider confirms success.

## 8. First 30 days

**Week 1 — Foundation:** resolve backend direction, verify migrations and auth, deploy health endpoint, test R2 access, inspect the current Vercel deployment and add CI build checks.

**Week 2 — Core workflow:** implement contacts, projects and tasks with tenant-safe access; build workflow templates and run history; test on mobile.

**Week 3 — Design partners:** interview target customers, publish a demo, recruit five pilot users and implement the highest-value workflow.

**Week 4 — Paid validation:** review activation and retention, test packaging/pricing, convert successful pilots and prioritize fixes from actual user feedback.

## 9. Definition of done for the first milestone

- A new user can sign up, verify identity and create a workspace.
- User A cannot read or modify User B's records or files.
- A user can create, update, search and delete core business records.
- A workflow can run, retry, fail visibly and be safely replayed.
- Integration status is truthful and permissions are explicit.
- No secret is exposed in client bundles, source control or logs.
- CI passes, production health checks pass, and backups can be restored.
- At least five target users have tested the core workflow and their feedback is recorded.

**Founder rule:** Build the smallest product that solves a painful recurring problem, charge only after value is proven, reinvest based on retention and margin, and expand only when customers pull the next feature into the roadmap.
