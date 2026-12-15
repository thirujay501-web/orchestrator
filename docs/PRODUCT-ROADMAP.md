# Five-product delivery sequence

1. **CreatorOS AI** — first validation product. Creator content calendar, scripts and captions, sponsorship CRM, media kit and campaign reporting. Connect YouTube/TikTok/Instagram only through approved OAuth scopes and platform APIs.
2. **Business Empire AI** — contacts, pipeline, reminders, estimates, invoices and team permissions.
3. **AI App Factory** — idea intake, requirements, starter templates, project milestones, AI build jobs and usage metering.
4. **Wealth Empire AI** — read-only portfolio, holdings, allocation, watchlists and research journal. Show source timestamps; do not imply trading or personalized recommendations.
5. **Property Empire AI** — properties, units, leases, maintenance, rent ledger and tenant communications with strict privacy boundaries.

Each product currently has a Next.js landing/workspace shell and common subscription plan definitions. The database migration establishes core tenant and subscription records. Product-specific domain tables, authenticated CRUD, external integrations, Stripe Checkout/webhooks, tests, and deployments remain future implementation work.

## Existing project archive review
The repository's pre-existing ZIP archives are preserved. Their binary contents were not decoded by the available GitHub text-fetch interface, so no claim is made that code from those archives has been reused. Before importing any archive, extract it in a safe workspace, inspect its license/dependencies/security and identify reusable modules; do not overwrite the original archive.
