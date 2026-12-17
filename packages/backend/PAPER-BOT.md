# Paper bot rollout
This branch targets the Neon / Cloudflare Worker backend, not Supabase. No live orders or broker sync are implemented. Settings are manual snapshots; daily decisions are proposals, not simulated fills or performance returns.

1. Confirm the deployed backend and database are the intended Neon stack. Do not apply this migration to an unrelated Supabase project.
2. Back up the database and apply migrations/0001_paper_bot.sql to the backend database after reviewing it. Existing Better Auth user table must exist.
3. Run node --test packages/wealth-paper/planner.test.mjs from the repo root, then pnpm install and pnpm build. Test the Worker with Wrangler.
4. Deploy the Worker with its existing database/auth configuration and cron trigger. Configure the web app's NEXT_PUBLIC_API_URL to the Worker URL and allowed origins to the actual web origin. Sign in through the existing Orchestrator auth flow.
5. Open /paper on Wealth Empire, enter a manual snapshot and target weights, enable and save. Reload from a second signed-in device to verify persistence. The scheduled Worker records at most one proposal per user per UTC day.
6. Disable the bot and save to stop future proposals. Verify the next scheduled run and inspect Worker logs if no decision appears. This is not live trading.
