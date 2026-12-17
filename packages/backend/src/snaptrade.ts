import type { Env } from "./env";

type JsonObject = Record<string, unknown>;
const API = "https://api.snaptrade.com/api/v1";

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return "{" + Object.keys(obj).sort().map(k => JSON.stringify(k) + ":" + canonical(obj[k])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function snapTradeConfigured(env: Env): boolean {
  return Boolean(env.SNAPTRADE_CLIENT_ID && env.SNAPTRADE_CONSUMER_KEY);
}

async function snapRequest<T>(env: Env, path: string, method = "GET", body?: JsonObject, extraQuery:Record<string,string>={}): Promise<T> {
  if (!snapTradeConfigured(env)) throw new Error("SnapTrade credentials are not configured in the Vercel backend.");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const query = new URLSearchParams({ clientId: env.SNAPTRADE_CLIENT_ID!, timestamp, ...extraQuery }).toString();
  // SnapTrade's authentication endpoints (including /snapTrade/login) live at
  // the API host root. Account, connection, symbol and trading endpoints live
  // under /api/v1. Sign the exact path that is sent on the wire.
  const isAuthenticationPath = path.startsWith("/snapTrade/");
  const requestPath = isAuthenticationPath ? path : "/api/v1" + path;
  const requestUrl = "https://api.snaptrade.com" + requestPath + "?" + query;
  const payload = canonical({ content: body && Object.keys(body).length ? body : null, path: requestPath, query });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SNAPTRADE_CONSUMER_KEY!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const signature = base64(new Uint8Array(digest));
  const response = await fetch(requestUrl, {
    method,
    headers: { "Signature": signature, "Content-Type": "application/json", "Accept": "application/json" },
    body: body && Object.keys(body).length ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  if (!response.ok) {
    // Do not echo provider response bodies; they may contain account or authorization details.
    throw new Error("SnapTrade request failed (" + response.status + "). Check API key access, connection status and broker permissions.");
  }
  try { return JSON.parse(text) as T; } catch { throw new Error("SnapTrade returned an unreadable response."); }
}

function rows(value: unknown): JsonObject[] {
  if (Array.isArray(value)) return value as JsonObject[];
  if (value && typeof value === "object") {
    const obj = value as JsonObject;
    for (const key of ["results","data","orders","recentOrders","positions","items"]) {
      if (Array.isArray(obj[key])) return obj[key] as JsonObject[];
    }
  }
  return [];
}

export async function createSnapTradePortal(env: Env, broker: "WEALTHSIMPLE" | "MOOMOO") {
  const redirect = env.APP_WEB_URL ? new URL("/integrations?brokerage=connected", env.APP_WEB_URL).toString() : undefined;
  const body: JsonObject = { broker, connectionType: "trade-if-available", showCloseButton: true, locale: "en" };
  if (redirect) body.customRedirect = redirect;
  const response = await snapRequest<JsonObject>(env, "/snapTrade/login", "POST", body);
  const url = response.redirectURI ?? response.redirect_uri ?? response.loginLink;
  if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("SnapTrade did not return a valid secure connection URL.");
  return { url, expiresInSeconds: 300, requestedAccess: "trade-if-available" as const };
}

export async function fetchSnapTradeSnapshot(env: Env) {
  const [accountsResponse, connectionsResponse] = await Promise.all([
    snapRequest<unknown>(env, "/accounts/all"),
    snapRequest<unknown>(env, "/authorizations")
  ]);
  const accounts = rows(accountsResponse);
  const connections = rows(connectionsResponse);
  if (accounts.length > 30) throw new Error("Too many brokerage accounts for a safe single sync. Contact support.");
  const enriched = await Promise.all(accounts.map(async account => {
    const id = typeof account.id === "string" ? account.id : "";
    if (!id) throw new Error("SnapTrade returned an account without an ID.");
    const balances = await snapRequest<unknown>(env, "/accounts/" + encodeURIComponent(id) + "/balances/v2");
    const investment = account.kind === "investment";
    const positions = investment
      ? await snapRequest<unknown>(env, "/accounts/" + encodeURIComponent(id) + "/positions/all")
      : [];
    return {
      account: {
        id,
        name: account.name ?? null,
        institutionName: account.institution_name ?? account.institutionName ?? null,
        currency: account.currency ?? null,
        kind: account.kind ?? null,
        cashOrMargin: account.cash_or_margin ?? (balances as JsonObject).cash_or_margin ?? null,
        status: account.status ?? null
      },
      balances,
      positions: rows(positions)
    };
  }));
  const safeConnections = connections.map(c => {
    const brokerage=c.brokerage as JsonObject|undefined;
    return {id:c.id??null,brokerageName:brokerage?.name??c.brokerage_name??null,brokerageSlug:brokerage?.slug??null,allowsTrading:brokerage?.allows_trading??null,connectionType:c.type??"unknown",disabled:c.disabled??null,createdDate:c.created_date??null,dataFreshnessMode:c.data_freshness_mode??null};
  });
  return {
    provider: "snaptrade",
    fetchedAt: new Date().toISOString(),
    status: "provider_verified",
    connectionCount: safeConnections.length,
    accountCount: enriched.length,
    connections: safeConnections,
    accounts: enriched,
    dataFreshness: "Per-account balances include provider freshness metadata; positions may be cached depending on the SnapTrade plan and broker."
  };
}

export async function searchSnapTradeSymbols(env:Env,query:string){
 const result=await snapRequest<unknown>(env,"/symbols","POST",{substring:query});
 return rows(result).map(s=>{
  const currency=s.currency as JsonObject|undefined,exchange=s.exchange as JsonObject|undefined,type=s.type as JsonObject|undefined;
  return {id:s.id,symbol:s.symbol,rawSymbol:s.raw_symbol,description:s.description,currency:currency?.code??null,exchange:exchange?.code??null,exchangeName:exchange?.name??null,securityType:type?.code??null};
 }).filter(s=>typeof s.id==="string"&&typeof s.symbol==="string"&&(s.securityType==="cs"||s.securityType==="et"));
}

export async function previewSnapTradeBuy(env:Env,input:{accountId:string;symbolId:string;symbol:string;currency:string;securityType:string;units:number;limitPrice:number}){
 if(!Number.isInteger(input.units)||input.units<1||input.units>100000)throw new Error("Quantity must be a whole number between 1 and 100,000 shares.");
 if(!Number.isFinite(input.limitPrice)||input.limitPrice<=0||input.limitPrice>1000000)throw new Error("Enter a valid positive limit price.");
 if(input.securityType!=="cs"&&input.securityType!=="et")throw new Error("Only common stocks and ETFs are enabled.");
 const accounts=rows(await snapRequest<unknown>(env,"/accounts/all"));
 const account=accounts.find(a=>a.id===input.accountId);
 if(!account)throw new Error("The selected account was not found in the current SnapTrade response.");
 if(account.kind!=="investment")throw new Error("Live orders are limited to investment accounts.");
 const balances=await snapRequest<JsonObject>(env,"/accounts/"+encodeURIComponent(input.accountId)+"/balances/v2");
 if(balances.cash_or_margin!=="cash")throw new Error("Live orders are limited to verified cash investment accounts. Margin or unknown account types are blocked.");
 const buyingPower=Array.isArray(balances.buying_power)?(balances.buying_power as JsonObject[]).find(x=>x.basis==="settled"&&x.currency===input.currency):undefined;
 const settled=Number(buyingPower?.amount);
 if(!buyingPower||!Number.isFinite(settled)||settled<=0)throw new Error("No settled cash buying power was reported in the security's currency. Orders are blocked rather than using margin or unsettled funds.");
 const net=balances.net_value as JsonObject|undefined;
 const reportedNet=net?.currency===input.currency?Number(net.amount):settled;
 const netValue=Number.isFinite(reportedNet)&&reportedNet>0?reportedNet:settled;
 const deployableCash=Math.max(0,settled-netValue*0.50);
 const maxOrderValue=Math.min(deployableCash,netValue*0.10);
 const gross=input.units*input.limitPrice;
 if(gross>maxOrderValue)throw new Error("Order exceeds the 10% per-position cash risk limit for this account.");
 const impact=await snapRequest<JsonObject>(env,"/trade/impact","POST",{
  account_id:input.accountId,action:"BUY",universal_symbol_id:input.symbolId,
  order_type:"Limit",time_in_force:"Day",price:input.limitPrice,units:input.units
 });
 const trade=impact.trade as JsonObject|undefined;
 const tradeId=typeof trade?.id==="string"?trade.id:"";
 const tradeSymbol=trade?.symbol as JsonObject|undefined;
 if(!tradeId||trade?.account!==input.accountId||trade?.action!=="BUY"||trade?.order_type!=="Limit"||trade?.time_in_force!=="Day"||Number(trade?.units)!==input.units||Math.abs(Number(trade?.price)-input.limitPrice)>0.000001||tradeSymbol?.universal_symbol_id!==input.symbolId)throw new Error("SnapTrade order-impact response did not match the requested cash buy order.");
 const impacts=Array.isArray(impact.trade_impacts)?impact.trade_impacts as JsonObject[]:[];
 const matching=impacts.find(x=>x.currency===input.currency)||impacts[0];
 const commission=matching?.estimated_commission==null?NaN:Number(matching.estimated_commission),forexFees=matching?.forex_fees==null?0:Number(matching.forex_fees);
 const remaining=matching?.remaining_cash==null?NaN:Number(matching.remaining_cash);
 const estimatedCost=gross+commission+forexFees;
 if(!Number.isFinite(commission)||!Number.isFinite(forexFees)||!Number.isFinite(remaining)||remaining<0)throw new Error("SnapTrade order-impact result is incomplete or shows negative remaining cash. Order blocked.");
 if(estimatedCost>maxOrderValue+0.000001)throw new Error("Estimated cost including provider fees exceeds the 10% per-position cash risk limit.");
 return {
  tradeId,
  account:{id:input.accountId,name:account.name??null,institutionName:account.institution_name??null,currency:account.currency??null},
  order:{symbol:input.symbol,currency:input.currency,side:"BUY",orderType:"Limit",timeInForce:"Day",units:input.units,limitPrice:input.limitPrice},
  impact,
  estimatedCost,
  estimatedCommission:commission,
  estimatedForexFees:forexFees,
  settledBuyingPower:settled,
  maxOrderValue,
  expiresAt:new Date(Date.now()+4*60*1000).toISOString()
 };
}

export async function submitSnapTradeCheckedOrder(env:Env,tradeId:string){
 if(!/^[0-9a-f-]{36}$/i.test(tradeId))throw new Error("Invalid checked trade ID.");
 return snapRequest<JsonObject>(env,"/trade/"+encodeURIComponent(tradeId),"POST",{wait_to_confirm:true});
}

export async function fetchSnapTradeAccountOrders(env:Env,accountId:string,days=30){
 const result=await snapRequest<unknown>(env,"/accounts/"+encodeURIComponent(accountId)+"/orders/all","GET",undefined,{days:String(Math.min(90,Math.max(1,days)))});
 return rows(result);
}
