import { NextRequest, NextResponse } from "next/server";
import { createSnaptradeClient, decryptSnaptradeSecret, getSnaptradeUser } from "../../../../lib/snaptrade";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedActions = new Set(["BUY", "SELL"]);
const allowedTypes = new Set(["Market", "Limit", "Stop", "StopLimit"]);
const allowedDurations = new Set(["Day", "GTC", "FOK", "IOC"]);

export async function POST(request: NextRequest) {
  const context = await getSnaptradeUser();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  if (process.env.SNAPTRADE_TRADING_ENABLED !== "true") {
    return NextResponse.json({ error: "Trading is disabled by the server. Enable SNAPTRADE_TRADING_ENABLED only after SnapTrade production trading approval and sandbox testing." }, { status: 403 });
  }
  if (!context.row?.account_handle || !context.row.encrypted_access_token) {
    return NextResponse.json({ error: "Connect a brokerage before placing an order." }, { status: 409 });
  }

  let body: any;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid order request." }, { status: 400 }); }

  const accountId = typeof body?.accountId === "string" ? body.accountId : "";
  const symbol = typeof body?.symbol === "string" ? body.symbol.trim().toUpperCase() : "";
  const action = typeof body?.action === "string" ? body.action.toUpperCase() : "";
  const orderType = typeof body?.orderType === "string" ? body.orderType : "";
  const timeInForce = typeof body?.timeInForce === "string" ? body.timeInForce : "";
  const units = Number(body?.units);
  const price = body?.price == null || body.price === "" ? undefined : Number(body.price);
  const stop = body?.stop == null || body.stop === "" ? undefined : Number(body.stop);

  if (body?.confirmed !== true) return NextResponse.json({ error: "Explicit order confirmation is required." }, { status: 400 });
  if (!accountId || !symbol || !allowedActions.has(action) || !allowedTypes.has(orderType) || !allowedDurations.has(timeInForce) || !Number.isFinite(units) || units <= 0) {
    return NextResponse.json({ error: "Provide a valid account, ticker, BUY/SELL action, supported order type, duration and positive share quantity." }, { status: 400 });
  }
  if ((orderType === "Limit" || orderType === "StopLimit") && !(Number.isFinite(price) && Number(price) > 0)) {
    return NextResponse.json({ error: "A positive limit price is required for this order type." }, { status: 400 });
  }
  if ((orderType === "Stop" || orderType === "StopLimit") && !(Number.isFinite(stop) && Number(stop) > 0)) {
    return NextResponse.json({ error: "A positive stop price is required for this order type." }, { status: 400 });
  }

  try {
    const client = createSnaptradeClient();
    const userId = context.row.account_handle;
    const userSecret = decryptSnaptradeSecret(context.row.encrypted_access_token);
    const [accountsResponse, connectionsResponse] = await Promise.all([
      client.accountInformation.listAllUserAccounts({ userId, userSecret }),
      client.connections.listBrokerageAuthorizations({ userId, userSecret }),
    ]);
    const account = (accountsResponse.data.results ?? []).find((item: any) => item.id === accountId && item.kind === "investment");
    if (!account) return NextResponse.json({ error: "The selected investment account does not belong to this Orchestrator user." }, { status: 403 });
    const connection = (connectionsResponse.data ?? []).find((item: any) => item.id === account.connection_id);
    if (!connection || connection.type !== "trade" || connection.disabled) {
      return NextResponse.json({ error: "This account does not have an active trade-enabled connection. Re-authorize it with trading access first." }, { status: 403 });
    }

    const result = await client.trading.placeForceOrder({
      account_id: accountId,
      action,
      symbol,
      order_type: orderType,
      time_in_force: timeInForce,
      units,
      ...(price !== undefined ? { price } : {}),
      ...(stop !== undefined ? { stop } : {}),
      userId,
      userSecret,
    });
    const data = result.data as any;
    return NextResponse.json({
      submitted: true,
      brokerageOrderId: data.brokerage_order_id ?? null,
      status: data.status ?? "SUBMITTED — verify with the brokerage",
      symbol,
      action,
      units,
      orderType,
      timeInForce,
      message: "The brokerage accepted the submission request. This does not mean the order has filled; check its status with the broker.",
      submittedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The brokerage rejected or could not process this order.";
    return NextResponse.json({ error: message.slice(0, 300), submitted: false }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
