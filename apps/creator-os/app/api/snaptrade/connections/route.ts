import { NextResponse } from "next/server";
import { createSnaptradeClient, decryptSnaptradeSecret, getSnaptradeUser } from "../../../../lib/snaptrade";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const context = await getSnaptradeUser();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  if (!context.row?.account_handle || !context.row.encrypted_access_token) {
    return NextResponse.json({ configured: false, connections: [] });
  }
  try {
    const client = createSnaptradeClient();
    const connections = await client.connections.listBrokerageAuthorizations({
      userId: context.row.account_handle,
      userSecret: decryptSnaptradeSecret(context.row.encrypted_access_token),
    });
    return NextResponse.json({
      configured: true,
      connections: (connections.data ?? []).map((connection: any) => ({
        id: connection.id,
        name: connection.brokerage?.name ?? connection.name ?? "Brokerage connection",
        type: connection.type ?? "read",
        disabled: Boolean(connection.disabled),
      })),
      fetchedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load brokerage permissions.";
    return NextResponse.json({ error: message.slice(0, 300) }, { status: 502 });
  }
}
