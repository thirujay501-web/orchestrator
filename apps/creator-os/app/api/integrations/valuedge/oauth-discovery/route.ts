import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ENDPOINT = "https://valuedge.app/mcp";
const PROTOCOL = "2026-07-28";

export async function POST() {
  try {
    // Deliberately request a private tool without credentials. This should only
    // return the provider's OAuth challenge; no portfolio data is requested
    // with a token and no credential is accepted or persisted here.
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": PROTOCOL,
        "Mcp-Method": "tools/call",
        "Mcp-Name": "get_my_portfolio",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "get_my_portfolio",
          arguments: {},
          _meta: {
            "io.modelcontextprotocol/protocolVersion": PROTOCOL,
            "io.modelcontextprotocol/clientInfo": { name: "orchestrator", version: "1.0.0" },
            "io.modelcontextprotocol/clientCapabilities": {},
          },
        },
      }),
      cache: "no-store",
      redirect: "manual",
    });

    const challenge = response.headers.get("www-authenticate") || "";
    const resourceMetadata = challenge.match(/resource_metadata="([^"]+)"/i)?.[1] ?? null;
    const scope = challenge.match(/scope="([^"]+)"/i)?.[1] ?? null;

    return NextResponse.json({
      provider: "ValuEdge",
      endpoint: ENDPOINT,
      httpStatus: response.status,
      oauthChallengePresent: response.status === 401 || response.status === 403 || Boolean(challenge),
      resourceMetadata,
      scope,
      challenge: challenge || null,
      message: resourceMetadata
        ? "ValuEdge supplied OAuth protected-resource metadata. The authorization server can now be discovered from that document."
        : challenge
          ? "ValuEdge returned an authorization challenge without a resource_metadata URL. Inspect the provider challenge before configuring OAuth."
          : response.ok
            ? "The private tool did not return an OAuth challenge. Its response must be inspected before choosing an authorization flow."
            : `ValuEdge returned HTTP ${response.status} without an OAuth metadata challenge.`,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      provider: "ValuEdge",
      error: "Could not reach the ValuEdge MCP endpoint to discover OAuth metadata.",
    }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
