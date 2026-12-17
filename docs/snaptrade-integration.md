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


## Trading support (guarded equity orders)

The Wealth Terminal now includes a confirmed equity order ticket for BUY and SELL orders using SnapTrade's commercial API.

- New and existing brokerage connections are sent through the hosted portal with `connectionType: "trade-if-available"`.
- Existing read-only connections must be re-authorized using their connection ID before trading is permitted.
- The server checks that the selected investment account belongs to the signed-in Orchestrator user and that its associated SnapTrade connection is active and has `type: "trade"`.
- The order API accepts equity Market, Limit, Stop and StopLimit orders with Day, GTC, FOK or IOC duration.
- The UI presents a review step and requires a separate authorization checkbox and confirmation click for each order.
- No automatic trading, scheduled orders, options, short selling or crypto orders are enabled.
- The API is disabled by default. Set `SNAPTRADE_TRADING_ENABLED=true` only after SnapTrade has approved the commercial account for trading and sandbox testing has passed. Keep it false otherwise.
- SnapTrade and the connected broker determine order acceptance, execution, fees and fill status. A successful submission is not proof of a fill.
- Market orders have no guaranteed price. Limit gross calculations exclude commissions, fees, FX and slippage. The current ticket does not show a broker-supplied order-impact preview.

Relevant SnapTrade references:
- Trading workflow: https://docs.snaptrade.com/docs/trading-with-snaptrade
- Order confirmation requirements: https://docs.snaptrade.com/docs/order-impact-and-confirmation
- Trading connection permissions: https://docs.snaptrade.com/reference/Authentication/Authentication_loginSnapTradeUser
- Place equity order: https://docs.snaptrade.com/reference/Trading/Trading_placeForceOrder

Do not enable production trading merely because the UI is present. First validate the complete flow with a SnapTrade Sandbox account and confirm institution-specific trading support.
