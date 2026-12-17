import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";
import { getWorkspaceId } from "../_lib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to view ValuEdge connection status." }, { status: 401 });
  try {
    const workspaceId = await getWorkspaceId(auth);
    const { data, error } = await auth.supabase.from("oauth_connections")
      .select("external_account_id,status,expires_at,scopes,updated_at")
      .eq("workspace_id", workspaceId).eq("provider", "valuedge");
    if (error) return NextResponse.json({ error: "Could not read ValuEdge connection metadata." }, { status: 502 });
    const connections = (data || []).map(row => ({
      resource: row.external_account_id,
      status: row.status,
      expiresAt: row.expires_at,
      scopes: row.scopes || [],
      updatedAt: row.updated_at,
      expired: !row.expires_at || new Date(row.expires_at).getTime() <= Date.now(),
    }));
    return NextResponse.json({
      configured: Boolean(process.env.VALUEDGE_TOKEN_ENCRYPTION_KEY && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)),
      marketDataConnected: connections.some(row => row.resource === "market-data" && row.status === "connected" && !row.expired),
      tradingConnected: connections.some(row => row.resource === "trading" && row.status === "connected" && !row.expired),
      connections,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load ValuEdge status." }, { status: 503 });
  }
}
