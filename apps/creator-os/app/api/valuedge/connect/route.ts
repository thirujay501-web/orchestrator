import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { authenticateRequest } from "../../_lib/auth";
import { createValuEdgeAdmin, encryptValuEdgeSecret, getWorkspaceId, hashValuEdgeState, makeValuEdgeRedirectUri, type ValuEdgeResource } from "../_lib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const ISSUER = "https://axmttnzfvzsfhcruhmce.supabase.co/auth/v1";
const RESOURCES: Record<ValuEdgeResource,string> = {
  "market-data": "https://valuedge.app/mcp/market-data",
  trading: "https://valuedge.app/mcp/trading",
};

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to connect ValuEdge." }, { status: 401 });
  let body: { resource?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 }); }
  const resource = body.resource;
  if (resource !== "market-data" && resource !== "trading") {
    return NextResponse.json({ error: "Choose the market-data or trading resource." }, { status: 400 });
  }
  try {
    const workspaceId = await getWorkspaceId(auth);
    const admin = createValuEdgeAdmin();
    await admin.from("valuedge_oauth_states").delete().lt("expires_at", new Date().toISOString());
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(64).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    const inserted = await admin.from("valuedge_oauth_states").insert({
      state_hash: hashValuEdgeState(state),
      user_id: auth.user.id,
      workspace_id: workspaceId,
      resource,
      code_verifier_ciphertext: encryptValuEdgeSecret(verifier),
      expires_at: expiresAt,
    });
    if (inserted.error) throw new Error("Could not create a secure ValuEdge authorization session.");
    const url = new URL(ISSUER + "/oauth/authorize");
    url.searchParams.set("client_id", process.env.VALUEDGE_OAUTH_CLIENT_ID || "ddd49fea-6345-4f66-8687-4735b599e220");
    url.searchParams.set("redirect_uri", makeValuEdgeRedirectUri());
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid profile offline_access");
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("resource", RESOURCES[resource]);
    return NextResponse.json({ authorizationUrl: url.toString(), expiresInSeconds: 600 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not start ValuEdge authorization." }, { status: 503 });
  }
}
