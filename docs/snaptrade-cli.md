# SnapTrade CLI in Orchestrator

Orchestrator's Wealth Terminal includes a local setup and diagnostics panel for the official SnapTrade CLI.

## What it does

The CLI is useful for a developer to verify their SnapTrade profile and inspect brokerage connections, accounts and positions from their own workstation. It is not a browser package and is not installed or run by the Vercel deployment.

Official repository: https://github.com/passiv/snaptrade-cli

## Install and authenticate

```bash
npm install -g @snaptrade/snaptrade-cli
snaptrade
```

On first run, choose the appropriate Personal or Commercial SnapTrade authentication flow. Keep the client ID and consumer key private. The CLI stores its profile credentials locally.

## Read-only diagnostics

```bash
snaptrade status
snaptrade brokers
snaptrade connections
snaptrade accounts
snaptrade positions --all
```

These commands inspect authentication and linked brokerage data. Orchestrator's in-app CLI panel intentionally omits order placement and trade commands.

## Website architecture

- The CLI is a local developer diagnostic tool.
- The Orchestrator website uses the SnapTrade TypeScript SDK from authenticated server routes.
- SnapTrade user secrets are encrypted server-side with `TOKEN_ENCRYPTION_KEY`.
- Brokerage linking uses the hosted SnapTrade Connection Portal.
- The website integration currently requests read-only access.
- The CLI and website integration do not share local credential files. A CLI login does not automatically connect the Orchestrator website; connect the brokerage through the Wealth Terminal's secure in-app flow as well.

## Limitations

- CLI commands must be run in a terminal on the user's own computer.
- Vercel serverless functions cannot host an interactive local terminal session.
- Broker support, available account types, permissions and data freshness depend on SnapTrade and each institution.
- Crypto.com is a separate exchange integration and is not connected by the SnapTrade CLI setup panel.
- No trading is enabled by the Orchestrator website integration.
