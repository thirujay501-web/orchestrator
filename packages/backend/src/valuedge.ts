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

export async function callValuEdgeTool(env: Env, server: "market-data" | "trading", name: string, args: Json, accessToken?:string): Promise<unknown> {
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
  if (accessToken) headers.Authorization = "Bearer " + accessToken;
  const response = await fetch("https://valuedge.app/mcp", {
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
    throw new Error("Connect ValuEdge to Orchestrator using the Integrations page. The ChatGPT ValuEdge connection cannot be reused by the deployed app.");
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

export async function runValuEdgeMarketScan(env: Env,accessToken?:string) {
  // One canonical market-data request per scan; it already includes benchmarks, breadth and dated movers.
  const market = await callValuEdgeTool(env, "market-data", "get_stock_market_data", {}, accessToken);
  const bySymbol = new Map<string, Json>();
  for (const row of extractRows(market)) {
    const security = (row.security && typeof row.security === "object" ? row.security : row) as Json;
    const symbol = typeof security.symbol === "string" ? security.symbol.toUpperCase() : "";
    if (!/^[A-Z0-9.\\-]{1,18}$/.test(symbol)) continue;
    const change = Number(row.changePercent ?? row.change_percent ?? 0);
    const relativeVolume = Number(row.relativeVolume ?? row.relative_volume ?? 0);
    if (!Number.isFinite(change) || change <= 0) continue;
    const score = Math.max(0, Math.min(35, change * 1.4)) + Math.max(0, Math.min(35, relativeVolume * 7)) + 20 + (relativeVolume >= 1.5 ? 10 : 0);
    const current = bySymbol.get(symbol);
    if (!current || score > Number(current.researchScore)) bySymbol.set(symbol, {
      symbol, name: security.name ?? null, exchange: security.exchange ?? null,
      currency: security.currency ?? null, sector: security.sector ?? null,
      changePercent: change, relativeVolume: Number.isFinite(relativeVolume) ? relativeVolume : null,
      researchScore: Math.round(score * 100) / 100,
      source: row.source ?? "ValuEdge market data",
      tradingDate: row.tradingDate ?? row.trading_date ?? null,
      riskFlags: [
        change >= 10 ? "Extreme one-day move; reversal and gap risk" : null,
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

function findStringDeep(value:unknown,keys:string[],depth=0):string|null{
 if(depth>8||value===null||typeof value!=="object")return null;
 if(Array.isArray(value)){for(const item of value){const found=findStringDeep(item,keys,depth+1);if(found)return found;}return null;}
 const obj=value as Json;
 for(const key of keys)if(typeof obj[key]==="string")return obj[key] as string;
 for(const child of Object.values(obj)){const found=findStringDeep(child,keys,depth+1);if(found)return found;}
 return null;
}

export async function previewValuEdgeBacktest(env:Env,symbol:string,lookbackYears:3|5|10,accessToken?:string){
 const config={lookback_years:lookbackYears,initial_cash:1000,allocation_percent:25,commission_bps:10,slippage_bps:10,risk_exit_mode:"daily_ohlc_conservative" as const};
 const strategy={kind:"sma_cross" as const,fast:20,slow:50};
 const preview=await callValuEdgeTool(env,"trading","preview_backtest",{symbol,config,strategy},accessToken) as Json;
 const fingerprint=findStringDeep(preview,["preview_fingerprint","previewFingerprint"]);
 if(!fingerprint||!/^[0-9a-f]{64}$/i.test(fingerprint))throw new Error("ValuEdge preview did not return a valid preview fingerprint.");
 return {symbol,config,strategy,previewFingerprint:fingerprint.toLowerCase(),preview,requestId:crypto.randomUUID()};
}

export async function runValuEdgeBacktest(env:Env,input:{symbol:string;config:Json;strategy:Json;previewFingerprint:string;requestId:string},accessToken?:string){
 return callValuEdgeTool(env,"trading","run_backtest",{symbol:input.symbol,config:input.config,strategy:input.strategy,preview_fingerprint:input.previewFingerprint,request_id:input.requestId},accessToken);
}

export async function getValuEdgeQuotes(env:Env,symbols:string[],accessToken?:string){
 if(!symbols.length||symbols.length>8)throw new Error("Provide between 1 and 8 listings.");
 return callValuEdgeTool(env,"market-data","get_stock_quotes",{symbols},accessToken);
}
