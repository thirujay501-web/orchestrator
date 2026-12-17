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
    ? new Set(["get_stock_market_data", "get_market_movers", "get_stock_quotes", "get_historical_stock_prices", "screen_stocks"])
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

function screenRows(value:unknown){
 const root=(value&&typeof value==="object"?value:{}) as Json;
 const data=(root.data&&typeof root.data==="object"?root.data:root) as Json;
 return {root,data,rows:Array.isArray(data.rows)?data.rows as Json[]:[]};
}
function finiteNumber(value:unknown):number|null{
 if(value===null||value===undefined||value==="")return null;
 const n=typeof value==="number"?value:Number(value);
 return Number.isFinite(n)?n:null;
}
function normalizeScreenRow(row:Json,market:"TSX"|"US"){
 const tech=(row.technicals&&typeof row.technicals==="object"?row.technicals:{}) as Json;
 const fundamentals=(row.fundamentals&&typeof row.fundamentals==="object"?row.fundamentals:{}) as Json;
 const bars=(row.dailyBars&&typeof row.dailyBars==="object"?row.dailyBars:{}) as Json;
 const volume=(bars.volumeComparison&&typeof bars.volumeComparison==="object"?bars.volumeComparison:{}) as Json;
 const score=finiteNumber(row.opportunityScore);
 const margin=finiteNumber(row.marginOfSafety);
 const rsi=finiteNumber(tech.rsi14),atr=finiteNumber(tech.atr14Percent);
 const risks:string[]=[];
 if(bars.status!=="confirmed")risks.push("Latest daily bar is not confirmed");
 if(tech.priceSma200State==="below")risks.push("Price is below its 200-day moving average");
 if(tech.priceSma50State==="below")risks.push("Price is below its 50-day moving average");
 if(rsi!==null&&rsi>=70)risks.push("RSI is at or above 70; overbought risk");
 if(rsi!==null&&rsi<=30)risks.push("RSI is at or below 30; weak-momentum risk");
 if(atr!==null&&atr>=0.05)risks.push("Daily ATR exceeds 5%; elevated volatility");
 if(finiteNumber(fundamentals.revenueGrowthYoy)!==null&&Number(fundamentals.revenueGrowthYoy)<0)risks.push("Latest reported revenue growth is negative");
 if(finiteNumber(fundamentals.epsGrowthYoy)!==null&&Number(fundamentals.epsGrowthYoy)<0)risks.push("Latest reported EPS growth is negative");
 if(margin!==null&&margin>0.5)risks.push("Very large modelled margin of safety; inspect valuation assumptions");
 if(finiteNumber(row.momentumScore)!==null&&Number(row.momentumScore)<40)risks.push("Provider momentum score is weak despite the overall opportunity score");
 if(row.capitulationDetected===true)risks.push("Provider detected a recent capitulation event; check volatility and event risk");
 if(finiteNumber(fundamentals.currentRatio)!==null&&Number(fundamentals.currentRatio)<1)risks.push("Current ratio is below 1; check short-term liquidity");
 if(finiteNumber(fundamentals.debtEquity)!==null&&Number(fundamentals.debtEquity)>2)risks.push("Debt-to-equity exceeds 2; check leverage risk");
 if(finiteNumber(row.beta)!==null&&Number(row.beta)>1.5)risks.push("Beta exceeds 1.5; higher market sensitivity");
 const fairDate=typeof row.fairValueUpdatedAt==="string"?new Date(row.fairValueUpdatedAt).getTime():NaN;
 if(Number.isFinite(fairDate)&&Date.now()-fairDate>30*86400000)risks.push("Fair-value model is more than 30 days old");
 return {
  market,symbol:row.symbol,name:row.companyName??null,exchange:row.exchangeShortName??row.exchange??null,
  currency:row.currency??row.priceCurrency??null,sector:row.sector??null,industry:row.industry??null,
  price:finiteNumber(row.price),fairValue:finiteNumber(row.fairValue),marginOfSafety:margin,marketCap:finiteNumber(row.marketCap),beta:finiteNumber(row.beta),valuationStatus:row.valuationStatus??null,opportunityLabel:row.opportunityLabel??null,capitulationDetected:row.capitulationDetected===true,capitulationDate:row.capitulationDate??null,
  opportunityScore:score,safetyScore:finiteNumber(row.safetyScore),qualityScore:finiteNumber(row.qualityScore),
  valueScore:finiteNumber(row.valueScore),growthScore:finiteNumber(row.growthScore),momentumScore:finiteNumber(row.momentumScore),
  scoreBreakdown:row.opportunityScoreBreakdown??null,
  priceAsOf:row.priceAsOf??tech.dataAsOf??null,fairValueUpdatedAt:row.fairValueUpdatedAt??null,
  fundamentalsUpdatedAt:row.fundamentalsUpdatedAt??null,marketDataUpdatedAt:row.marketDataUpdatedAt??null,
  priceChange1d:finiteNumber(tech.changePercent??tech.return1d),
  relativeVolume:finiteNumber(volume.relative??tech.relativeVolumeEod),
  rsi14:rsi,priceSma200State:tech.priceSma200State??null,atr14Percent:atr,
  latestBarStatus:bars.status??"unknown",isEtf:row.isEtf===true,riskFlags:risks,
  source:"ValuEdge Opportunity Index"
 };
}
export async function runValuEdgeMarketScan(env: Env,accessToken?:string) {
 const [tsxResult,usResult,marketContext]=await Promise.all([
  callValuEdgeTool(env,"market-data","screen_stocks",{preset_id:"quality-undervalued",limit:12,market:"TSX"},accessToken),
  callValuEdgeTool(env,"market-data","screen_stocks",{preset_id:"quality-undervalued",limit:12,market:"US"},accessToken),
  callValuEdgeTool(env,"market-data","get_stock_market_data",{},accessToken)
 ]);
 const tsx=screenRows(tsxResult),us=screenRows(usResult);
 const candidates=[...tsx.rows.map(r=>normalizeScreenRow(r,"TSX")),...us.rows.map(r=>normalizeScreenRow(r,"US"))]
  .filter(r=>typeof r.symbol==="string"&&r.opportunityScore!==null)
  .sort((a,b)=>Number(b.opportunityScore)-Number(a.opportunityScore));
 const meta=(screen:ReturnType<typeof screenRows>)=>({
  total:screen.data.total??null,rawTotal:screen.data.rawTotal??null,
  matchingResultsCount:screen.data.matchingResultsCount??null,
  resultSetComplete:screen.data.resultSetComplete??false,
  appliedFilters:screen.data.appliedFilters??null,
  coverage:screen.data.coverage??null,
  freshness:(screen.root.metadata as Json|undefined)?.freshness??null
 });
 return {
  provider:"ValuEdge Opportunity Index",
  retrievedAt:new Date().toISOString(),
  basis:"Dated, completed-session fundamentals and technicals. TSX and US screens each use a bounded candidate window and are not exhaustive or intraday.",
  ranking:"Candidates are ordered by ValuEdge's published opportunity score. The score is not a probability of profit or a buy instruction.",
  preset:"quality-undervalued",
  candidateCount:candidates.length,
  candidates,
  screens:{tsx:meta(tsx),us:meta(us)},
  marketContext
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
