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
  } catch {
    url.searchParams.set("valuedge", "error");
    url.searchParams.set("reason", "token_exchange_failed");
  }
  return NextResponse.redirect(url);
}
