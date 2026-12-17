import { NextResponse } from "next/server";
import { createSnaptradeClient, decryptSnaptradeSecret, getSnaptradeUser } from "../../../../lib/snaptrade";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const context = await getSnaptradeUser();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  if (!context.row?.account_handle || !context.row.encrypted_access_token) {
    return NextResponse.json({ configured: false, connected: false, accounts: [], message: "No SnapTrade brokerage identity has been created yet." });
  }

  try {
    const client = createSnaptradeClient();
    const userId = context.row.account_handle;
    const userSecret = decryptSnaptradeSecret(context.row.encrypted_access_token);
    const response = await client.accountInformation.listAllUserAccounts({ userId, userSecret });
    const rawAccounts = response.data.results ?? [];
    const accounts = await Promise.all(rawAccounts.map(async (account: any) => {
      let positions: any[] = [];
      if (account.kind === "investment") {
        try {
          const result = await client.accountInformation.getAllAccountPositions({
            accountId: account.id,
            userId,
            userSecret,
          });
          const positionPayload: unknown = result.data;
          if (Array.isArray(positionPayload)) {
            positions = positionPayload;
          } else if (positionPayload && typeof positionPayload === "object" && "positions" in positionPayload) {
            const nestedPositions = (positionPayload as { positions?: unknown }).positions;
            positions = Array.isArray(nestedPositions) ? nestedPositions : [];
          }
        } catch {
          // Preserve account visibility if an institution temporarily withholds positions.
        }
      }
      return {
        id: account.id,
        connectionId: account.connection_id ?? null,
        name: account.name ?? account.number ?? "Brokerage account",
        institution: account.institution_name ?? account.institution?.name ?? "Connected institution",
        kind: account.kind ?? "unknown",
        currency: account.currency ?? account.balance?.currency ?? null,
        netValue: account.balance?.total?.amount ?? account.balance?.total ?? account.net_value ?? null,
        positions: positions.map((position: any) => ({
          symbol: position.symbol?.symbol ?? position.symbol?.raw_symbol ?? position.symbol ?? position.ticker?.symbol ?? "—",
          description: position.symbol?.description ?? position.symbol?.name ?? "",
          units: position.units ?? null,
          price: position.price ?? null,
          currency: position.currency ?? position.price_currency ?? null,
          marketValue: position.market_value ?? position.value ?? null,
        })),
      };
    }));
    return NextResponse.json({
      configured: true,
      connected: accounts.length > 0,
      fetchedAt: new Date().toISOString(),
      source: "SnapTrade",
      accounts,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load brokerage accounts.";
    return NextResponse.json({ error: message.slice(0, 300) }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
