import { NextRequest, NextResponse } from "next/server";
import { requireSnapTradeOwner } from "../../snaptrade/_lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function keyMode(key: string) {
  if (key.startsWith("sk_live_")) return "sk_live_";
  if (key.startsWith("sk_test_")) return "sk_test_";
  if (key.startsWith("rk_live_")) return "rk_live_";
  if (key.startsWith("rk_test_")) return "rk_test_";
  if (key.startsWith("rk_")) return "rk_";
  return "unknown";
}

export async function GET(request: NextRequest) {
  const owner = await requireSnapTradeOwner(request);
  if (owner.response) return owner.response;

  const key = process.env.STRIPE_MASTER_KEY?.trim();
  if (!key) return NextResponse.json({ ok: false, error: "STRIPE_MASTER_KEY is not configured.", keyMode: "missing" }, { status: 503 });

  try {
    const response = await fetch("https://api.stripe.com/v1/balance", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return NextResponse.json({
      ok: response.status === 200,
      stripeStatus: response.status,
      keyMode: keyMode(key),
      requestId: response.headers.get("request-id") || response.headers.get("x-request-id"),
    }, {
      status: response.status === 200 ? 200 : 502,
      headers: { "Cache-Control": "no-store", "Pragma": "no-cache" },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Stripe read-only verification request failed.", keyMode: keyMode(key) }, { status: 502 });
  }
}
