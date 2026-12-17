import { NextRequest, NextResponse } from "next/server";
import { requireSnapTradeOwner } from "../_lib/owner";
import { snaptradeRequest } from "../_lib/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const guarded = await requireSnapTradeOwner(request);
  if (guarded.response) return guarded.response;
  try {
    const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
    const result = await snaptradeRequest<{ redirectURI?: string; sessionId?: string }>(
      "/api/v1/snapTrade/login",
      "POST",
      { connectionType: "read", darkMode: true, customRedirect: `${origin}/?module=integrations` }
    );
    if (!result.redirectURI) return NextResponse.json({ error: "SnapTrade did not return a connection portal URL." }, { status: 502 });
    return NextResponse.json({ redirectURI: result.redirectURI, expiresInSeconds: 300, connectionPermission: "read-only" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create SnapTrade connection portal." }, { status: 502 });
  }
}
