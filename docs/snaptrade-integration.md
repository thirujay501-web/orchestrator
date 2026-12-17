# SnapTrade brokerage integration

Orchestrator uses SnapTrade's Commercial API Key flow for user-managed brokerage connections.

## What is implemented

- Authenticated Next.js server routes create a SnapTrade user for the signed-in Orchestrator user and open SnapTrade's hosted Connection Portal.
- The connection request is explicitly read-only (`connectionType: "read"`).
- The SnapTrade per-user secret is encrypted with AES-256-GCM before it is stored in the existing `oauth_connections` table. The browser can read connection metadata only; it cannot read encrypted credential columns.
- A server route retrieves connected accounts and investment positions. The UI displays account values and positions when the provider supplies them.
- Broker login, password entry and MFA remain inside SnapTrade's hosted portal. Orchestrator never asks users to type brokerage credentials into its own forms.

## Required server environment

Set these in the Vercel project for the Creator OS deployment. Never prefix them with `NEXT_PUBLIC_`.

- `SNAPTRADE_CLIENT_ID`: Commercial SnapTrade client ID.
- `SNAPTRADE_CONSUMER_KEY`: Commercial SnapTrade consumer key.
- `TOKEN_ENCRYPTION_KEY`: exactly 64 hexadecimal characters (32 random bytes). Generate with `openssl rand -hex 32`.
- `SUPABASE_SERVICE_ROLE_KEY`: existing server-only Supabase service-role key.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: existing Supabase auth configuration.

The SnapTrade client ID and consumer key come from the SnapTrade Commercial dashboard: https://dashboard.snaptrade.com/. Start with its free Build plan and sandbox/test connections. Production access and billing approval are separate steps.

## User flow

1. Sign in to Orchestrator with the Supabase account that owns the workspace.
2. Open Investing & Wealth and choose **Connect brokerage securely**.
3. Select the brokerage in SnapTrade's Connection Portal and complete its authorization/MFA steps.
4. Return to Orchestrator and choose **Refresh accounts**.
5. Account balances and positions are fetched from SnapTrade. Data freshness depends on the broker and SnapTrade plan.

## Important limitations

- This integration is read-only. It does not place trades or move money.
- Broker availability and capabilities depend on the user's region, account type, and SnapTrade approval. Verify each brokerage in the SnapTrade dashboard before promising availability.
- SnapTrade's free Build tier is for development/testing and supports up to five brokerage connections. Commercial production Launch pricing currently starts at USD $100/month plus applicable connected-user charges. Check https://snaptrade.com/pricing before launch.
- Crypto.com is not included in the SnapTrade brokerage list in this app. Its exchange market-data and private account APIs require a separate integration.
- No real brokerage account has been connected or tested by this code change. Test with SnapTrade Sandbox first, then use the user's own brokerage login through the hosted portal.
