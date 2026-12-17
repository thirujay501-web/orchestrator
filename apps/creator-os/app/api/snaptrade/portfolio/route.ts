import { NextRequest, NextResponse } from "next/server";
import { requireSnapTradeOwner } from "../_lib/owner";
import { snaptradeRequest } from "../_lib/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Account = { id: string; name?: string; institution_name?: string; institution?: { name?: string }; kind?: string; number?: string; currency?: string };
type Balance = { net_value?: unknown; cash?: unknown; buying_power?: unknown; data_freshness?: { as_of?: string } };
type Positions = { results?: Array<Record<string, unknown>>; data_freshness?: { as_of?: string } };

export async function GET(request: NextRequest) {
  const guarded = await requireSnapTradeOwner(request);
  if (guarded.response) return guarded.response;
  try {
    const accountData = await snaptradeRequest<{ results?: Account[] }>("/api/v1/accounts/all", "GET");
    const accounts = (accountData.results || []).slice(0, 20);
    const portfolios = await Promise.allSettled(accounts.map(async account => {
      const [balance, positions] = await Promise.all([
        snaptradeRequest<Balance>(`/api/v1/accounts/${encodeURIComponent(account.id)}/balances/v2`, "GET"),
        account.kind === "investment"
          ? snaptradeRequest<Positions>(`/api/v1/accounts/${encodeURIComponent(account.id)}/positions/all`, "GET")
          : Promise.resolve({ results: [] } as Positions),
      ]);
      return {
        id: account.id,
        name: account.name || "Brokerage account",
        institution: account.institution_name || account.institution?.name || "Brokerage",
        kind: account.kind || "unknown",
        currency: account.currency || null,
        balances: { netValue: balance.net_value ?? null, cash: balance.cash ?? [], buyingPower: balance.buying_power ?? null, asOf: balance.data_freshness?.as_of ?? null },
        positions: (positions.results || []).slice(0, 200).map(position => ({
          symbol: (position.instrument as Record<string, unknown> | undefined)?.symbol ?? null,
          description: (position.instrument as Record<string, unknown> | undefined)?.description ?? null,
          kind: (position.instrument as Record<string, unknown> | undefined)?.kind ?? null,
          quantity: position.units ?? null,
          price: position.price ?? null,
          costBasis: position.cost_basis ?? null,
          currency: position.currency ?? null,
          marketValue: position.market_value ?? null,
        })),
      };
    }));
    const results = portfolios.map((item, index) => item.status === "fulfilled"
      ? { ...item.value, status: "synced" }
      : { id: accounts[index].id, name: accounts[index].name || "Brokerage account", institution: accounts[index].institution_name || accounts[index].institution?.name || "Brokerage", kind: accounts[index].kind || "unknown", status: "partial", error: "This account could not be refreshed." });
    return NextResponse.json({ source: "SnapTrade Personal API", fetchedAt: new Date().toISOString(), accountCount: results.length, accounts: results, tradingEnabled: false, note: "Read-only portfolio access. Balances and positions may be cached according to your SnapTrade plan and brokerage." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load SnapTrade accounts." }, { status: 502 });
  }
}
