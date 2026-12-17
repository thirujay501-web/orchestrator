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
    const body = await request.json().catch(() => ({})) as { returnTo?: unknown };
    const base = new URL(origin);
    let returnTo = `${base.origin}/?module=integrations`;
    if (typeof body.returnTo === "string") {
      const requested = new URL(body.returnTo, base);
      const module = requested.searchParams.get("module");
      if (requested.origin === base.origin && requested.pathname === "/" && (module === "wealth" || module === "integrations")) returnTo = requested.toString();
    }
    const result = await snaptradeRequest<{ redirectURI?: string; sessionId?: string }>(
      "/snapTrade/login",
      "POST",
      { connectionType: "read", darkMode: true, customRedirect: returnTo }
    );
    if (!result.redirectURI) return NextResponse.json({ error: "SnapTrade did not return a connection portal URL." }, { status: 502 });
    return NextResponse.json({ redirectURI: result.redirectURI, expiresInSeconds: 300, connectionPermission: "read-only" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create SnapTrade connection portal." }, { status: 502 });
  }
}
