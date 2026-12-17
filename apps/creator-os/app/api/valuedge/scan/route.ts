import { NextRequest, NextResponse } from "next/server";
import { runValuEdgeMarketScan } from "@orchestrator/backend/valuedge";
import { authenticateRequest } from "../../_lib/auth";
import { getWorkspaceId, refreshValuEdgeAccessToken } from "../_lib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to run a ValuEdge market scan." }, { status: 401 });
  try {
    const workspaceId = await getWorkspaceId(auth);
    const accessToken = await refreshValuEdgeAccessToken(workspaceId, "market-data");
    const result = await runValuEdgeMarketScan({} as never, accessToken);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ValuEdge market scan failed.";
    const status = /connect valuedge/i.test(message) || /expired/i.test(message) ? 409 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
