# Paper bot rollout
This branch targets the Neon / Cloudflare Worker backend, not Supabase. The `/paper` allocation bot remains paper-only: settings are manual snapshots and daily decisions are proposals, not simulated fills or performance returns. A separate `/integrations` workflow connects SnapTrade/ValuEdge and supports explicitly confirmed, cash-only limit BUY orders; those live orders are never generated automatically from paper decisions or scanner rankings.

1. Confirm the deployed backend and database are the intended Neon stack. Do not apply this migration to an unrelated Supabase project.
2. Back up the database and apply migrations/0001_paper_bot.sql and migrations/0002_investing_integrations.sql to the backend database after reviewing it. Existing Better Auth user table must exist.
3. Run node --test packages/wealth-paper/planner.test.mjs from the repo root, then pnpm install and pnpm build. Test the Worker with Wrangler.
4. Deploy the Worker with its existing database/auth configuration and cron trigger. Configure the web app's NEXT_PUBLIC_API_URL to the Worker URL and allowed origins to the actual web origin. Sign in through the existing Orchestrator auth flow.
5. Open /paper on Wealth Empire, enter a manual snapshot and target weights, enable and save. Reload from a second signed-in device to verify persistence. The scheduled Worker records at most one proposal per user per UTC day.
6. Disable the bot and save to stop future proposals. Verify the next scheduled run and inspect Worker logs if no decision appears. This is not live trading.


## Historical backtest engine

The branch also includes an authenticated `POST /api/wealth/paper/backtest` endpoint and a UI under `/paper`. It accepts daily OHLC bars per symbol (1–10 symbols, 22–1000 ordered bars each) and runs a 5/20-day simple-moving-average crossover with next-available-bar-open execution, configurable fees and slippage. Position size is capped at 10% of marked equity and total exposure at 50%; it is long-only, cash-only, and never borrows or shorts. A zero balance produces zero positions and zero profit, not synthetic capital.

Run the backtest tests with `node --test packages/wealth-paper/*.test.mjs`. Results include marked-to-market equity, realized trade fills, fees, net profit/loss and maximum drawdown. This local endpoint does not fetch market data or persist backtest runs. A user must supply valid historical OHLC bars. The separate ValuEdge Research Lab integration performs provider-hosted backtests; the SnapTrade integration handles live brokerage sync and explicit user-confirmed cash BUY orders. Neither can guarantee future or positive returns; FX/tax treatment is not included in the local OHLC simulator. Backtest results are historical and cannot guarantee future or positive returns.
