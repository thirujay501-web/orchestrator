import type { Env } from "./env";

type Json = Record<string, unknown>;
const META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "orchestrator", version: "1.0.0" },
  "io.modelcontextprotocol/clientCapabilities": {}
};

function parseMcpBody(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch {}
  const dataLines = trimmed.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trim());
  for (const line of dataLines.reverse()) {
    try { return JSON.parse(line); } catch {}
  }
  throw new Error("ValuEdge returned an unreadable MCP response.");
}

export async function callValuEdgeTool(env: Env, server: "market-data" | "trading", name: string, args: Json): Promise<unknown> {
  const allowed = server === "market-data"
    ? new Set(["get_stock_market_data", "get_market_movers", "get_stock_quotes", "get_historical_stock_prices"])
    : new Set(["preview_backtest", "run_backtest", "get_backtest_result", "list_saved_backtests"]);
  if (!allowed.has(name)) throw new Error("This ValuEdge tool is not enabled in Orchestrator.");
  const headers: Record<string,string> = {
    "Content-Type": "application/json",
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/call",
    "Mcp-Name": name
  };
  if (env.VALUEDGE_MCP_ACCESS_TOKEN) headers.Authorization = "Bearer " + env.VALUEDGE_MCP_ACCESS_TOKEN;
  const response = await fetch("https://valuedge.app/mcp/" + server, {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: crypto.randomUUID(),
      method: "tools/call",
      params: { name, arguments: args, _meta: META }
    })
  });
  const raw = await response.text();
  if (response.status === 401 || response.status === 403) {
    throw new Error("ValuEdge requires a separate OAuth authorization for this Orchestrator app. The ChatGPT ValuEdge connection cannot be reused by the deployed app.");
  }
  if (!response.ok) throw new Error("ValuEdge MCP request failed (" + response.status + ").");
  const parsed = parseMcpBody(raw) as Json | null;
  if (parsed && parsed.error) throw new Error("ValuEdge rejected the request. Check tool access and account plan.");
  const result = parsed?.result as Json | undefined;
  if (result?.isError) throw new Error("ValuEdge reported a tool error.");
  if (result?.structuredContent) return result.structuredContent;
  const content = result?.content;
  if (Array.isArray(content)) {
    for (const item of content) {
      if (item && typeof item === "object" && typeof (item as Json).text === "string") {
        const text = (item as Json).text as string;
        try { return JSON.parse(text); } catch { return { text }; }
      }
    }
  }
  return result ?? parsed;
}

function extractRows(value: unknown): Json[] {
  const found: Json[] = [];
  const visit = (v: unknown, depth: number) => {
    if (depth > 7 || v === null || typeof v !== "object") return;
    if (Array.isArray(v)) {
      if (v.length && v.every(x => x && typeof x === "object" && ("security" in (x as Json) || "symbol" in (x as Json)))) {
        found.push(...v as Json[]);
      } else for (const item of v) visit(item, depth + 1);
      return;
    }
    for (const child of Object.values(v as Json)) visit(child, depth + 1);
  };
  visit(value, 0);
  return found;
}

export async function runValuEdgeMarketScan(env: Env) {
  const [market, gainers, unusual] = await Promise.all([
    callValuEdgeTool(env, "market-data", "get_stock_market_data", {}),
    callValuEdgeTool(env, "market-data", "get_market_movers", { kind: "gainers", limit: 20 }),
    callValuEdgeTool(env, "market-data", "get_market_movers", { kind: "unusual_volume", limit: 20 })
  ]);
  const bySymbol = new Map<string, Json>();
  for (const row of [...extractRows(gainers), ...extractRows(unusual), ...extractRows(market)]) {
    const security = (row.security && typeof row.security === "object" ? row.security : row) as Json;
    const symbol = typeof security.symbol === "string" ? security.symbol.toUpperCase() : "";
    if (!/^[A-Z0-9.\-]{1,18}$/.test(symbol)) continue;
    const change = Number(row.changePercent ?? row.change_percent ?? 0);
    const relativeVolume = Number(row.relativeVolume ?? row.relative_volume ?? 0);
    const score = Math.max(0, Math.min(35, change * 1.4)) + Math.max(0, Math.min(35, relativeVolume * 7)) + (change > 0 ? 20 : 0) + (relativeVolume >= 1.5 ? 10 : 0);
    const current = bySymbol.get(symbol);
    if (!current || score > Number(current.researchScore)) bySymbol.set(symbol, {
      symbol,
      name: security.name ?? null,
      exchange: security.exchange ?? null,
      currency: security.currency ?? null,
      sector: security.sector ?? null,
      changePercent: Number.isFinite(change) ? change : null,
      relativeVolume: Number.isFinite(relativeVolume) ? relativeVolume : null,
      researchScore: Math.round(score * 100) / 100,
      source: row.source ?? "ValuEdge market movers",
      tradingDate: row.tradingDate ?? row.trading_date ?? null,
      riskFlags: [
        Math.abs(change) >= 10 ? "Extreme one-day move; reversal and gap risk" : null,
        relativeVolume >= 3 ? "Unusually high volume; verify catalyst and liquidity" : null,
        "Momentum ranking only; valuation and fundamentals still need review"
      ].filter(Boolean)
    });
  }
  const candidates = [...bySymbol.values()].sort((a,b)=>Number(b.researchScore)-Number(a.researchScore)).slice(0,20);
  return {
    provider: "ValuEdge MCP",
    retrievedAt: new Date().toISOString(),
    basis: "Source-dated market movers; may be end-of-day rather than intraday.",
    ranking: "Research score blends positive price momentum and relative volume. It is not a buy signal or probability of profit.",
    candidateCount: candidates.length,
    candidates,
    market
  };
}

export function isValuEdgeAuthRequired(message: string): boolean {
  return message.includes("separate OAuth authorization");
}
