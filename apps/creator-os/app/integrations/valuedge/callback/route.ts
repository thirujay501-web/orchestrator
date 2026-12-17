import { NextRequest, NextResponse } from "next/server";
import { completeValuEdgeOAuth } from "../../../api/valuedge/_lib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL("/?module=integrations", request.url);
  const providerError = request.nextUrl.searchParams.get("error");
  if (providerError) {
    url.searchParams.set("valuedge", "error");
    url.searchParams.set("reason", "authorization_denied");
    return NextResponse.redirect(url);
  }
  const code = request.nextUrl.searchParams.get("code") || "";
  const state = request.nextUrl.searchParams.get("state") || "";
  if (!code || !state) {
    url.searchParams.set("valuedge", "error");
    url.searchParams.set("reason", "missing_callback_parameters");
    return NextResponse.redirect(url);
  }
  try {
    const result = await completeValuEdgeOAuth(code, state);
    url.searchParams.set("valuedge", "connected");
    url.searchParams.set("resource", result.resource);
  } catch (error) {
    url.searchParams.set("valuedge", "error");
    const reason = error instanceof Error ? error.message.slice(0, 160) : "ValuEdge token exchange failed. Reconnect and retry.";
    url.searchParams.set("reason", reason);
  }
  return NextResponse.redirect(url);
}
