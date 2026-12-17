import { NextRequest, NextResponse } from "next/server";
import { createSnaptradeClient, decryptSnaptradeSecret, encryptSnaptradeSecret, getSnaptradeUser } from "../../../../lib/snaptrade";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const context = await getSnaptradeUser();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  if (!process.env.SNAPTRADE_CLIENT_ID || !process.env.SNAPTRADE_CONSUMER_KEY) {
    return NextResponse.json({ error: "Add SNAPTRADE_CLIENT_ID and SNAPTRADE_CONSUMER_KEY to the Vercel server environment before connecting a brokerage." }, { status: 503 });
  }
  if (!process.env.TOKEN_ENCRYPTION_KEY) {
    return NextResponse.json({ error: "Add TOKEN_ENCRYPTION_KEY to the Vercel server environment before connecting a brokerage." }, { status: 503 });
  }

  let broker: string | undefined;
  let reconnect: string | undefined;
  let reconnect: string | undefined;
  try {
    const body = await request.json();
    broker = typeof body?.broker === "string" ? body.broker.trim().toUpperCase() : undefined;
    reconnect = typeof body?.connectionId === "string" ? body.connectionId : undefined;
    reconnect = typeof body?.connectionId === "string" ? body.connectionId : undefined;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const client = createSnaptradeClient();
    const snaptradeUserId = context.row?.account_handle || `orchestrator_${context.user.id.replace(/-/g, "")}`;
    let userSecret: string;

    if (context.row?.encrypted_access_token) {
      userSecret = decryptSnaptradeSecret(context.row.encrypted_access_token);
    } else {
      const registration = await client.authentication.registerSnapTradeUser({ userId: snaptradeUserId });
      userSecret = registration.data.userSecret ?? "";
      if (!userSecret) throw new Error("SnapTrade did not return a user secret.");
      const { error } = await context.admin.from("oauth_connections").upsert({
        workspace_id: context.workspaceId,
        provider: "snaptrade",
        account_handle: snaptradeUserId,
        external_account_id: "snaptrade-user",
        scopes: ["read"],
        encrypted_access_token: encryptSnaptradeSecret(userSecret),
        encrypted_refresh_token: null,
        status: "manual",
      }, { onConflict: "workspace_id,provider,external_account_id" });
      if (error) throw new Error("Unable to securely save the SnapTrade user credentials.");
    }

    const login = await client.authentication.loginSnapTradeUser({
      userId: snaptradeUserId,
      userSecret,
      connectionType: reconnect ? "trade" : "trade-if-available",
      ...(broker ? { broker } : {}),
      ...(reconnect ? { reconnect } : {}),
      customRedirect: new URL("/?module=wealth&brokerage=connected", request.nextUrl.origin).toString(),
    });
    if (!("redirectURI" in login.data) || !login.data.redirectURI) {
      throw new Error("SnapTrade did not return a brokerage connection link.");
    }
    return NextResponse.json({ redirectURI: login.data.redirectURI, expiresInSeconds: 300, access: "trade-if-available" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to start SnapTrade connection.";
    return NextResponse.json({ error: message.slice(0, 300) }, { status: 502 });
  }
}
