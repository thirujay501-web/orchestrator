type Json = Record<string, unknown>;
const META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "orchestrator", version: "1.0.0" },
  "io.modelcontextprotocol/clientCapabilities": {},
};

function parseMcpBody(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch {}
  const lines = trimmed.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trim());
  for (const line of lines.reverse()) { try { return JSON.parse(line); } catch {} }
  throw new Error("ValuEdge returned an unreadable response.");
}

async function callValuEdgeTool(name: string, args: Json, accessToken: string): Promise<unknown> {
  const allowed = new Set(["screen_stocks", "get_stock_market_data", "get_market_movers", "get_stock_quotes", "get_historical_stock_prices"]);
  if (!allowed.has(name)) throw new Error("This ValuEdge tool is not enabled in Orchestrator.");
  const response = await fetch("https://valuedge.app/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": name,
      Authorization: "Bearer " + accessToken,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method: "tools/call", params: { name, arguments: args, _meta: META } }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const raw = await response.text();
  if (response.status === 401) throw new Error("ValuEdge authorization expired or was not accepted. Reconnect the research resource.");
  if (response.status === 403) {
    const detail = raw.toLowerCase();
    if (/plan|allowance|limit|trial|subscription/.test(detail)) throw new Error("Your ValuEdge plan or remaining allowance does not include this screen.");
    throw new Error("ValuEdge denied access to this research resource. Check the approved permissions and reconnect if needed.");
  }
  if (!response.ok) throw new Error("ValuEdge research request failed (" + response.status + ").");
  const parsed = parseMcpBody(raw) as Json | null;
  if (parsed && parsed.error) throw new Error("ValuEdge rejected the market-data request.");
  const result = parsed?.result as Json | undefined;
  if (result?.isError) throw new Error("ValuEdge reported a market-data tool error.");
  if (result?.structuredContent) return result.structuredContent;
  if (Array.isArray(result?.content)) {
    for (const item of result.content) {
      if (item && typeof item === "object" && typeof (item as Json).text === "string") {
        const text = (item as Json).text as string;
        try { return JSON.parse(text); } catch { return { text }; }
      }
    }
  }
  return result ?? parsed;
}

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function getScreenRows(value: unknown) {
  const root = (value && typeof value === "object" ? value : {}) as Json;
  const data = (root.data && typeof root.data === "object" ? root.data : root) as Json;
  return { root, data, rows: Array.isArray(data.rows) ? data.rows as Json[] : [] };
}

function normalizeRow(row: Json, market: "TSX" | "US") {
  const technicals = (row.technicals && typeof row.technicals === "object" ? row.technicals : {}) as Json;
  const fundamentals = (row.fundamentals && typeof row.fundamentals === "object" ? row.fundamentals : {}) as Json;
  const dailyBars = (row.dailyBars && typeof row.dailyBars === "object" ? row.dailyBars : {}) as Json;
  const volume = (dailyBars.volumeComparison && typeof dailyBars.volumeComparison === "object" ? dailyBars.volumeComparison : {}) as Json;
  const rsi = finiteNumber(technicals.rsi14);
  const atr = finiteNumber(technicals.atr14Percent);
  const risks: string[] = [];
  if (dailyBars.status !== "confirmed") risks.push("Latest daily bar is not confirmed");
  if (technicals.priceSma200State === "below") risks.push("Price is below its 200-day moving average");
  if (technicals.priceSma50State === "below") risks.push("Price is below its 50-day moving average");
  if (rsi !== null && rsi >= 70) risks.push("RSI is at or above 70; overbought risk");
  if (rsi !== null && rsi <= 30) risks.push("RSI is at or below 30; weak-momentum risk");
  if (atr !== null && atr >= 0.05) risks.push("Daily ATR exceeds 5%; elevated volatility");
  if (finiteNumber(fundamentals.revenueGrowthYoy) !== null && Number(fundamentals.revenueGrowthYoy) < 0) risks.push("Latest reported revenue growth is negative");
  if (finiteNumber(fundamentals.epsGrowthYoy) !== null && Number(fundamentals.epsGrowthYoy) < 0) risks.push("Latest reported EPS growth is negative");
  if (finiteNumber(fundamentals.currentRatio) !== null && Number(fundamentals.currentRatio) < 1) risks.push("Current ratio is below 1; check short-term liquidity");
  if (finiteNumber(fundamentals.debtEquity) !== null && Number(fundamentals.debtEquity) > 2) risks.push("Debt-to-equity exceeds 2; check leverage risk");
  if (finiteNumber(row.beta) !== null && Number(row.beta) > 1.5) risks.push("Beta exceeds 1.5; higher market sensitivity");
  return {
    market,
    symbol: typeof row.symbol === "string" ? row.symbol : "",
    name: typeof row.companyName === "string" ? row.companyName : null,
    exchange: row.exchangeShortName ?? row.exchange ?? null,
    currency: row.currency ?? row.priceCurrency ?? null,
    price: finiteNumber(row.price),
    fairValue: finiteNumber(row.fairValue),
    marketCap: finiteNumber(row.marketCap),
    opportunityScore: finiteNumber(row.opportunityScore),
    safetyScore: finiteNumber(row.safetyScore),
    qualityScore: finiteNumber(row.qualityScore),
    valueScore: finiteNumber(row.valueScore),
    growthScore: finiteNumber(row.growthScore),
    momentumScore: finiteNumber(row.momentumScore),
    priceAsOf: row.priceAsOf ?? technicals.dataAsOf ?? null,
    fairValueUpdatedAt: row.fairValueUpdatedAt ?? null,
    relativeVolume: finiteNumber(volume.relative ?? technicals.relativeVolumeEod),
    rsi14: rsi,
    atr14Percent: atr,
    latestBarStatus: dailyBars.status ?? "unknown",
    riskFlags: risks,
    source: "ValuEdge Opportunity Index",
  };
}

export async function runValuEdgeMarketScan(accessToken: string) {
  const outcomes = await Promise.allSettled([
    callValuEdgeTool("screen_stocks", { preset_id: "quality-undervalued", limit: 12, market: "TSX" }, accessToken),
    callValuEdgeTool("screen_stocks", { preset_id: "quality-undervalued", limit: 12, market: "US" }, accessToken),
    callValuEdgeTool("get_stock_market_data", {}, accessToken),
  ]);
  const errors = outcomes.flatMap((outcome, index) => outcome.status === "rejected" ? [{ market: ["TSX screen", "US screen", "market context"][index], message: outcome.reason instanceof Error ? outcome.reason.message : "Provider request failed." }] : []);
  const tsx = getScreenRows(outcomes[0].status === "fulfilled" ? outcomes[0].value : null);
  const us = getScreenRows(outcomes[1].status === "fulfilled" ? outcomes[1].value : null);
  const marketContext = outcomes[2].status === "fulfilled" ? outcomes[2].value : null;
  const candidates = [
    ...tsx.rows.map(row => normalizeRow(row, "TSX")),
    ...us.rows.map(row => normalizeRow(row, "US")),
  ].filter(row => row.symbol && row.opportunityScore !== null)
    .sort((a, b) => Number(b.opportunityScore) - Number(a.opportunityScore));
  return {
    provider: "ValuEdge Opportunity Index",
    retrievedAt: new Date().toISOString(),
    basis: "Dated, completed-session fundamentals and technicals. TSX and US screens each use a bounded candidate window and are not exhaustive or intraday.",
    ranking: "Candidates are ordered by ValuEdge's published opportunity score. The score is not a probability of profit or a buy instruction.",
    candidateCount: candidates.length,
    candidates,
    screens: {
      tsx: { total: tsx.data.total ?? null, resultSetComplete: tsx.data.resultSetComplete ?? false, coverage: tsx.data.coverage ?? null },
      us: { total: us.data.total ?? null, resultSetComplete: us.data.resultSetComplete ?? false, coverage: us.data.coverage ?? null },
    },
    marketContext,
    errors,
  };
}
