import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const ENDPOINT = "https://valuedge.app/mcp";
const PROTOCOL = "2026-07-28";

async function callValuEdge(name: string, args: Record<string, unknown>) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": PROTOCOL,
      "Mcp-Method": "tools/call",
      "Mcp-Name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name,
        arguments: args,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": PROTOCOL,
          "io.modelcontextprotocol/clientInfo": { name: "orchestrator", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
    cache: "no-store",
  });
  const raw = await response.text();
  if (response.status === 401 || response.status === 403) {
    return { authenticated: false, authRequired: true, message: "ValuEdge requires your account authorization for this research tool. Private portfolio data remains unavailable until OAuth is completed." };
  }
  if (!response.ok) throw new Error(`ValuEdge returned HTTP ${response.status}.`);
  let payload: any;
  try {
    const dataLine = raw.split("\n").find((line) => line.startsWith("data:"));
    payload = JSON.parse(dataLine ? dataLine.slice(5).trim() : raw);
  } catch {
    throw new Error("ValuEdge returned an unreadable MCP response.");
  }
  if (payload?.error) {
    const message = String(payload.error.message || "ValuEdge research request failed.");
    return { authenticated: false, authRequired: /auth|unauthor|sign.?in|permission/i.test(message), message };
  }
  const result = payload?.result;
  if (result?.isError) {
    const message = (result.content || []).map((part: any) => part.text || "").join("\n") || "ValuEdge could not complete the request.";
    return { authenticated: false, authRequired: /auth|unauthor|sign.?in|permission/i.test(message), message };
  }
  return { authenticated: true, data: result?.structuredContent ?? result?.content ?? result };
}

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("auth-discovery") === "1") {
    const probe = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": PROTOCOL, "Mcp-Method": "tools/call", "Mcp-Name": "get_my_portfolio" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_my_portfolio", arguments: {}, _meta: { "io.modelcontextprotocol/protocolVersion": PROTOCOL, "io.modelcontextprotocol/clientInfo": { name: "orchestrator", version: "1.0.0" }, "io.modelcontextprotocol/clientCapabilities": {} } } }),
      cache: "no-store",
    });
    return NextResponse.json({ status: probe.status, wwwAuthenticate: probe.headers.get("www-authenticate"), resourceMetadata: probe.headers.get("www-authenticate")?.match(/resource_metadata="([^"]+)"/)?.[1] ?? null, body: (await probe.text()).slice(0, 3000) }, { headers: { "Cache-Control": "no-store" } });
  }
  try {
    const result = await callValuEdge("search_securities", { query: "TSX:RY" });
    return NextResponse.json({
      provider: "ValuEdge",
      endpoint: ENDPOINT,
      reachable: true,
      publicResearch: result.authenticated,
      privateAccount: false,
      authRequired: result.authRequired ?? false,
      message: result.message ?? "ValuEdge MCP is reachable. Private account access still requires your ValuEdge OAuth authorization.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({
      provider: "ValuEdge",
      reachable: false,
      publicResearch: false,
      privateAccount: false,
      message: error instanceof Error ? error.message : "Could not reach ValuEdge.",
    }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  let body: { ticker?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const ticker = String(body.ticker || "").trim().slice(0, 40);
  if (!ticker || !/^[A-Za-z0-9.^:-]+$/.test(ticker)) {
    return NextResponse.json({ error: "Enter a valid ticker or exchange-qualified symbol, such as TSX:RY." }, { status: 400 });
  }
  try {
    const lookup = await callValuEdge("search_securities", { query: ticker });
    if (!lookup.authenticated) {
      return NextResponse.json({ error: lookup.message, authRequired: lookup.authRequired ?? false }, { status: 403 });
    }
    return NextResponse.json({
      provider: "ValuEdge",
      ticker,
      result: lookup.data,
      note: "Security lookup returned by ValuEdge. Valuation, fundamentals, screening and private portfolio data may require ValuEdge OAuth and plan allowances.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "ValuEdge lookup failed." }, { status: 502 });
  }
}
