import { Hono } from "hono";
import { cors } from "hono/cors";
import { neon } from "@neondatabase/serverless";
import { createAuth } from "./auth";
import type { Env } from "./env";
import { savePaperSettings, readPaper, runPaper } from "./paper-bot";
import { runHistoricalBacktest } from "./paper-backtest.js";
import { createSnapTradePortal, fetchSnapTradeSnapshot, snapTradeConfigured, searchSnapTradeSymbols, previewSnapTradeBuy, submitSnapTradeCheckedOrder, fetchSnapTradeAccountOrders } from "./snaptrade";
import { runValuEdgeMarketScan, previewValuEdgeBacktest, runValuEdgeBacktest, getValuEdgeQuotes } from "./valuedge";
import { startValuEdgeOAuth, completeValuEdgeOAuth, getValuEdgeAccessToken } from "./valuedge-oauth";
type Vars={userId:string};
const app=new Hono<{Bindings:Env;Variables:Vars}>();
app.use("*",async(c,next)=>{const origins=c.env.ALLOWED_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean);return cors({origin:o=>o&&origins.includes(o)?o:"",allowMethods:["GET","POST","PUT","DELETE","OPTIONS"],allowHeaders:["Content-Type","Authorization"],credentials:true})(c,next)});
app.get("/health",async c=>{try{const sql=neon(c.env.DATABASE_URL);await sql`SELECT 1 AS ok`;return c.json({ok:true,service:"orchestrator-backend",database:"connected",environment:c.env.APP_ENV})}catch{return c.json({ok:false,service:"orchestrator-backend",database:"unavailable",environment:c.env.APP_ENV},503)}});
app.on(["GET","POST"],"/api/auth/*",c=>createAuth(c.env).handler(c.req.raw));
app.use("/api/*",async(c,next)=>{if(c.req.path.startsWith("/api/auth/")||c.req.path==="/api/integrations/valuedge/callback")return next();const session=await createAuth(c.env).api.getSession({headers:c.req.raw.headers});if(!session?.user?.id)return c.json({error:"Unauthorized"},401);c.set("userId",session.user.id);return next()});
app.get("/api/wealth/paper",async c=>c.json(await readPaper(c.env,c.get("userId"))));
app.put("/api/wealth/paper",async c=>{
  let body:unknown;
  try { body=await c.req.json(); } catch { return c.json({error:"Invalid JSON"},400); }
  try { await savePaperSettings(c.env,c.get("userId"),body); }
  catch { return c.json({error:"Could not save settings; check inputs and database configuration"},400); }
  return c.json({ok:true});
});
app.post("/api/wealth/paper/backtest",async c=>{
  const contentLength=Number(c.req.header("content-length")??0);
  if(contentLength>3*1024*1024) return c.json({error:"Backtest payload must be under 3 MB"},413);
  let body:unknown;
  try { body=await c.req.json(); } catch { return c.json({error:"Invalid JSON"},400); }
  try {
    if(!body || typeof body!=="object") return c.json({error:"Invalid backtest request"},400);
    const b=body as {startingCash?:unknown;barsBySymbol?:unknown;feeBps?:unknown;slippageBps?:unknown};
    const result=runHistoricalBacktest({startingCash:b.startingCash as number,barsBySymbol:b.barsBySymbol as Parameters<typeof runHistoricalBacktest>[0]["barsBySymbol"],feeBps:b.feeBps as number|undefined,slippageBps:b.slippageBps as number|undefined});
    return c.json(result);
  } catch(error) { return c.json({error:error instanceof Error?error.message:"Backtest failed"},400); }
});

function isSnapTradeOwner(env:Env,userId:string){const allowed=env.SNAPTRADE_ALLOWED_USER_ID||env.SNAPTRADE_OWNER_USER_ID;return Boolean(allowed&&allowed===userId)}
app.get("/api/integrations/status",async c=>{
 const userId=c.get("userId");
 const sql=neon(c.env.DATABASE_URL);
 let saved:any=null,scanState:any=null,valuedgeTokens:any[]=[];
 try{const rows=await sql`SELECT synced_at,snapshot FROM brokerage_sync_snapshots WHERE user_id=${userId} AND provider='snaptrade' LIMIT 1`;saved=rows[0]??null}catch{}
 try{const rows=await sql`SELECT last_attempt_at,last_status,last_error FROM market_scan_scheduler_state WHERE user_id=${userId} LIMIT 1`;scanState=rows[0]??null}catch{}
 try{valuedgeTokens=await sql`SELECT resource,expires_at,refresh_token_ciphertext FROM valuedge_oauth_tokens WHERE user_id=${userId}`}catch{}
 return c.json({
  snaptrade:{configured:snapTradeConfigured(c.env),ownerAuthorized:isSnapTradeOwner(c.env,userId),lastSyncedAt:saved?.synced_at??null,connectionCount:saved?.snapshot?.connectionCount??0,accountCount:saved?.snapshot?.accountCount??0},
  valuedge:{server:"https://valuedge.app/mcp",marketDataConnected:valuedgeTokens.some(x=>x.resource==="market-data"),marketDataExpiresAt:valuedgeTokens.find(x=>x.resource==="market-data")?.expires_at??null,marketDataRefreshAvailable:Boolean(valuedgeTokens.find(x=>x.resource==="market-data")?.refresh_token_ciphertext),tradingConnected:valuedgeTokens.some(x=>x.resource==="trading"),tradingExpiresAt:valuedgeTokens.find(x=>x.resource==="trading")?.expires_at??null,tradingRefreshAvailable:Boolean(valuedgeTokens.find(x=>x.resource==="trading")?.refresh_token_ciphertext),encryptionKeyConfigured:Boolean(c.env.VALUEDGE_TOKEN_ENCRYPTION_KEY||c.env.TOKEN_ENCRYPTION_KEY),lastScanAttemptAt:scanState?.last_attempt_at??null,scheduledScanStatus:scanState?.last_status??"not scheduled",scheduledScanError:scanState?.last_error??null,note:"ValuEdge market-data and Research Lab servers require separate OAuth grants. The ChatGPT connector session is not reused."}
 });
});

app.post("/api/integrations/valuedge/connect",async c=>{
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const resource=body.resource==="market-data"||body.resource==="trading"?body.resource:null;
 if(!resource)return c.json({error:"Choose market-data or trading resource."},400);
 const sql=neon(c.env.DATABASE_URL);
 try{return c.json(await startValuEdgeOAuth(c.env,sql,c.get("userId"),resource))}
 catch(error){return c.json({error:error instanceof Error?error.message:"Could not start ValuEdge OAuth."},503)}
});
app.post("/api/integrations/valuedge/callback",async c=>{
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid OAuth callback payload."},400)}
 const code=typeof body.code==="string"?body.code:"",state=typeof body.state==="string"?body.state:"";
 if(!code||!state)return c.json({error:"OAuth code and state are required."},400);
 const sql=neon(c.env.DATABASE_URL);
 try{const result=await completeValuEdgeOAuth(c.env,sql,code,state);return c.json({ok:true,resource:result.resource,expiresAt:result.expiresAt})}
 catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge authorization failed."},400)}
});

app.post("/api/integrations/snaptrade/portal",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials must be configured in Vercel project environment variables."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"Set SNAPTRADE_OWNER_USER_ID or SNAPTRADE_ALLOWED_USER_ID in Vercel to the signed-in owner account ID."},403);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const broker=body?.broker;
 if(broker!=="WEALTHSIMPLE"&&broker!=="MOOMOO")return c.json({error:"Choose WEALTHSIMPLE or MOOMOO."},400);
 try{return c.json(await createSnapTradePortal(c.env,broker))}catch{return c.json({error:"Could not create a SnapTrade connection portal. Verify the Personal API key and broker access."},502)}
});

app.post("/api/integrations/snaptrade/symbols",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials are not configured."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured."},403);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const query=typeof body.query==="string"?body.query.trim():"";
 if(query.length<2||query.length>60)return c.json({error:"Enter at least 2 characters for symbol search."},400);
 try{return c.json({symbols:await searchSnapTradeSymbols(c.env,query)})}
 catch{return c.json({error:"SnapTrade symbol search failed."},502)}
});
app.post("/api/integrations/snaptrade/orders/preview",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials are not configured."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured."},403);
 const sql=neon(c.env.DATABASE_URL);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const accountId=typeof body.accountId==="string"?body.accountId:"";
 const symbolId=typeof body.symbolId==="string"?body.symbolId:"";
 const symbol=typeof body.symbol==="string"?body.symbol:"";
 const currency=typeof body.currency==="string"?body.currency:"";
 const securityType=typeof body.securityType==="string"?body.securityType:"";
 const units=Number(body.units),limitPrice=Number(body.limitPrice);
 if(!/^[0-9a-f-]{36}$/i.test(accountId)||!/^[0-9a-f-]{36}$/i.test(symbolId)||!/^[A-Z0-9.-]{1,18}$/.test(symbol)||!/^[A-Z]{3}$/.test(currency))return c.json({error:"Invalid account or security selection."},400);
 try{
  const recent=await sql`SELECT created_at FROM snaptrade_order_previews WHERE user_id=${userId} AND account_id=${accountId} ORDER BY created_at DESC LIMIT 1`;
  if(recent.length&&Date.now()-new Date(recent[0].created_at).getTime()<15*1000)return c.json({error:"A checked order preview was just created for this account. Wait 15 seconds before previewing another."},429);
  const prepared=await previewSnapTradeBuy(c.env,{accountId,symbolId,symbol,currency,securityType,units,limitPrice});
  const id=crypto.randomUUID();
  const orderRequest={...prepared.order,estimatedCost:prepared.estimatedCost,estimatedCommission:prepared.estimatedCommission,estimatedForexFees:prepared.estimatedForexFees,settledBuyingPower:prepared.settledBuyingPower,maxOrderValue:prepared.maxOrderValue,account:prepared.account};
  await sql`INSERT INTO snaptrade_order_previews(id,user_id,trade_id,account_id,order_request,impact,expires_at) VALUES(${id},${userId},${prepared.tradeId},${accountId},${JSON.stringify(orderRequest)}::jsonb,${JSON.stringify(prepared.impact)}::jsonb,${prepared.expiresAt})`;
  return c.json({previewId:id,order:orderRequest,impact:prepared.impact,expiresAt:prepared.expiresAt,confirmationRequired:true});
 }catch(error){return c.json({error:error instanceof Error?error.message:"Order preview failed"},422)}
});
app.post("/api/integrations/snaptrade/orders/confirm",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials are not configured."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured."},403);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const previewId=typeof body.previewId==="string"?body.previewId:"";
 if(body.confirm!==true||!/^[0-9a-f-]{36}$/i.test(previewId))return c.json({error:"Explicit confirmation and a valid preview ID are required."},400);
 const sql=neon(c.env.DATABASE_URL);
 try{
  const existing=await sql`SELECT id,status,order_result,order_request FROM snaptrade_order_previews WHERE id=${previewId} AND user_id=${userId} LIMIT 1`;
  if(!existing.length)return c.json({error:"Order preview not found."},404);
  if(existing[0].status==="submitted")return c.json({ok:true,reused:true,status:"submitted",order:existing[0].order_result,request:existing[0].order_request});
  if(existing[0].status==="submission_uncertain"||existing[0].status==="submitting")return c.json({error:"This order's submission state is uncertain. Check the brokerage's order history before attempting another order."},409);
  const claim=await sql`UPDATE snaptrade_order_previews SET status='submitting',confirmed_at=now() WHERE id=${previewId} AND user_id=${userId} AND status='previewed' AND expires_at>now() RETURNING trade_id`;
  if(!claim.length)return c.json({error:"Order preview expired or was already used. Create a fresh preview."},409);
  try{
   const order=await submitSnapTradeCheckedOrder(c.env,claim[0].trade_id);
   const request=existing[0].order_request as any;
   let brokerageOrder:any=null;
   try{
    const accountId=request?.account?.id;
    if(typeof accountId==="string"){
     const claim=await sql`INSERT INTO snaptrade_order_reconciliation_state(user_id,account_id,last_attempt_at) VALUES(${userId},${accountId},now()) ON CONFLICT(user_id,account_id) DO UPDATE SET last_attempt_at=now() WHERE snaptrade_order_reconciliation_state.last_attempt_at<now()-interval '15 seconds' RETURNING account_id`;
     if(claim.length){
      const providerOrders=await fetchSnapTradeAccountOrders(c.env,accountId,30);
      brokerageOrder=providerOrders.find(o=>o.brokerage_order_id===order.brokerage_order_id)??null;
     }
    }
   }catch{}
   const orderResult={submission:order,brokerageOrder,reconciledAt:brokerageOrder?new Date().toISOString():null};
   const providerStatus=typeof order.status==="string"?order.status.toUpperCase():"";
   const finalStatus=providerStatus==="REJECTED"||providerStatus==="FAILED"?"rejected":"submitted";
   await sql`UPDATE snaptrade_order_previews SET status=${finalStatus},order_result=${JSON.stringify(orderResult)}::jsonb WHERE id=${previewId} AND user_id=${userId}`;
   return c.json({ok:true,reused:false,status:finalStatus,order:orderResult,request:existing[0].order_request});
  }catch{
   await sql`UPDATE snaptrade_order_previews SET status='submission_uncertain' WHERE id=${previewId} AND user_id=${userId}`;
   return c.json({error:"The broker submission could not be verified. Check your brokerage order history before retrying; Orchestrator will not submit this preview again."},502);
  }
 }catch{return c.json({error:"Order confirmation persistence failed. No safe retry is available; check your brokerage before proceeding."},503)}
});

app.post("/api/integrations/snaptrade/orders/reconcile",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials are not configured."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured."},403);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const accountId=typeof body.accountId==="string"?body.accountId:"";
 if(!/^[0-9a-f-]{36}$/i.test(accountId))return c.json({error:"Invalid account ID."},400);
 const sql=neon(c.env.DATABASE_URL);
 try{
  const claim=await sql`INSERT INTO snaptrade_order_reconciliation_state(user_id,account_id,last_attempt_at) VALUES(${userId},${accountId},now()) ON CONFLICT(user_id,account_id) DO UPDATE SET last_attempt_at=now() WHERE snaptrade_order_reconciliation_state.last_attempt_at<now()-interval '15 seconds' RETURNING account_id`;
  if(!claim.length)return c.json({error:"Order history was just checked. Wait at least 15 seconds before refreshing again."},429);
  const providerOrders=await fetchSnapTradeAccountOrders(c.env,accountId,30);
  const local=await sql`SELECT id,order_result FROM snaptrade_order_previews WHERE user_id=${userId} AND account_id=${accountId} AND order_result IS NOT NULL`;
  let matched=0;
  for(const item of local){
   const current=item.order_result as any;
   const submission=current?.submission??current;
   const brokerageOrder=providerOrders.find(o=>o.brokerage_order_id===submission?.brokerage_order_id)??null;
   if(brokerageOrder){matched++;await sql`UPDATE snaptrade_order_previews SET order_result=${JSON.stringify({submission,brokerageOrder,reconciledAt:new Date().toISOString()})}::jsonb WHERE id=${item.id} AND user_id=${userId}`;}
  }
  return c.json({ok:true,matched,providerOrderCount:providerOrders.length,orders:providerOrders});
 }catch(error){return c.json({error:error instanceof Error?error.message:"Brokerage order reconciliation failed."},502)}
});

app.get("/api/integrations/snaptrade/orders",async c=>{
 const userId=c.get("userId");
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured."},403);
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT id,status,order_request,order_result,created_at,expires_at,confirmed_at FROM snaptrade_order_previews WHERE user_id=${userId} ORDER BY created_at DESC LIMIT 20`;return c.json({orders:rows})}
 catch{return c.json({error:"Order history table is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});

app.post("/api/integrations/snaptrade/sync",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials must be configured as Cloudflare Worker secrets."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured for this Orchestrator user."},403);
 const sql=neon(c.env.DATABASE_URL);
 try{
  const cached=await sql`SELECT snapshot,synced_at FROM brokerage_sync_snapshots WHERE user_id=${userId} AND provider='snaptrade' LIMIT 1`;
  if(cached.length&&Date.now()-new Date(cached[0].synced_at).getTime()<5*60*1000){
   return c.json({ok:true,cached:true,syncedAt:cached[0].synced_at,connectionCount:cached[0].snapshot?.connectionCount??0,accountCount:cached[0].snapshot?.accountCount??0,snapshot:cached[0].snapshot});
  }
  const snapshot=await fetchSnapTradeSnapshot(c.env);
  await sql`INSERT INTO brokerage_sync_snapshots(user_id,provider,snapshot,synced_at) VALUES(${userId},'snaptrade',${JSON.stringify(snapshot)}::jsonb,now()) ON CONFLICT(user_id,provider) DO UPDATE SET snapshot=EXCLUDED.snapshot,synced_at=now()`;
  return c.json({ok:true,cached:false,syncedAt:snapshot.fetchedAt,connectionCount:snapshot.connectionCount,accountCount:snapshot.accountCount,snapshot});
 }catch(error){return c.json({error:error instanceof Error?error.message:"SnapTrade sync failed"},502)}
});
app.get("/api/integrations/snaptrade/snapshot",async c=>{
 const userId=c.get("userId");
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured for this Orchestrator user."},403);
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT snapshot,synced_at FROM brokerage_sync_snapshots WHERE user_id=${userId} AND provider='snaptrade' LIMIT 1`;return c.json(rows[0]??{snapshot:null,synced_at:null})}
 catch{return c.json({error:"Brokerage snapshot table is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});

app.post("/api/investing/quote",async c=>{
 const userId=c.get("userId"),sql=neon(c.env.DATABASE_URL);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const symbol=typeof body.symbol==="string"?body.symbol.trim().toUpperCase():"";
 if(!/^[A-Z0-9][A-Z0-9./:^=_-]{0,31}$/.test(symbol))return c.json({error:"Provide a valid exchange-qualified ticker."},400);
 try{const accessToken=await getValuEdgeAccessToken(c.env,sql,userId,"market-data");const quote=await getValuEdgeQuotes(c.env,[symbol],accessToken);return c.json({quote})}
 catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge quote lookup failed."},502)}
});

app.post("/api/investing/scan",async c=>{
 const userId=c.get("userId"),sql=neon(c.env.DATABASE_URL);
 try{
  const accessToken=await getValuEdgeAccessToken(c.env,sql,userId,"market-data");
  const result=await runValuEdgeMarketScan(c.env,accessToken);
  await sql`INSERT INTO market_scan_runs(user_id,provider,result) VALUES(${userId},'valuedge_mcp',${JSON.stringify(result)}::jsonb)`;
  return c.json({ok:true,result});
 }catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge market scan failed"},502)}
});

app.post("/api/investing/backtests/preview",async c=>{
 const userId=c.get("userId"),sql=neon(c.env.DATABASE_URL);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const symbol=typeof body.symbol==="string"?body.symbol.trim().toUpperCase():"";
 const years=Number(body.lookbackYears);
 if(!/^[A-Z0-9][A-Z0-9.-]{0,17}$/.test(symbol)||![3,5,10].includes(years))return c.json({error:"Provide a supported ticker and a 3, 5 or 10 year lookback."},400);
 try{
  const accessToken=await getValuEdgeAccessToken(c.env,sql,userId,"trading");
  const prepared=await previewValuEdgeBacktest(c.env,symbol,years as 3|5|10,accessToken);
  const id=crypto.randomUUID();
  await sql`INSERT INTO valuedge_backtest_previews(id,user_id,symbol,config,strategy,preview_fingerprint,request_id,preview) VALUES(${id},${userId},${symbol},${JSON.stringify(prepared.config)}::jsonb,${JSON.stringify(prepared.strategy)}::jsonb,${prepared.previewFingerprint},${prepared.requestId},${JSON.stringify(prepared.preview)}::jsonb)`;
  return c.json({previewId:id,symbol,lookbackYears:years,preview:prepared.preview,expiresInMinutes:120});
 }catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge backtest preview failed"},502)}
});
app.post("/api/investing/backtests/run",async c=>{
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const previewId=typeof body.previewId==="string"?body.previewId:"";
 if(!/^[0-9a-f-]{36}$/i.test(previewId))return c.json({error:"Invalid preview ID"},400);
 const userId=c.get("userId"),sql=neon(c.env.DATABASE_URL);
 try{
  const existing=await sql`SELECT id,result,created_at FROM valuedge_backtest_runs WHERE user_id=${userId} AND preview_id=${previewId} LIMIT 1`;
  if(existing.length)return c.json({run:existing[0],reused:true});
  const rows=await sql`SELECT id,symbol,config,strategy,preview_fingerprint,request_id,expires_at FROM valuedge_backtest_previews WHERE id=${previewId} AND user_id=${userId} LIMIT 1`;
  const p=rows[0];if(!p)return c.json({error:"Backtest preview not found"},404);
  if(new Date(p.expires_at).getTime()<Date.now())return c.json({error:"Backtest preview expired. Create a fresh preview."},410);
  const usage=await sql`SELECT count(*)::int AS count FROM valuedge_backtest_runs WHERE user_id=${userId} AND created_at>now()-interval '1 hour'`;
  if(Number(usage[0]?.count??0)>=8)return c.json({error:"ValuEdge Research Lab allows up to 8 backtest runs per hour on the connected plan. Try again later."},429);
  const accessToken=await getValuEdgeAccessToken(c.env,sql,userId,"trading");
  const result=await runValuEdgeBacktest(c.env,{symbol:p.symbol,config:p.config,strategy:p.strategy,previewFingerprint:p.preview_fingerprint,requestId:p.request_id},accessToken);
  const saved=await sql`INSERT INTO valuedge_backtest_runs(user_id,preview_id,request_id,result) VALUES(${userId},${previewId},${p.request_id},${JSON.stringify(result)}::jsonb) ON CONFLICT(request_id) DO UPDATE SET result=EXCLUDED.result RETURNING id,result,created_at`;
  return c.json({run:saved[0],reused:false});
 }catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge backtest run failed"},502)}
});
app.get("/api/investing/backtests",async c=>{
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT id,preview_id,result,created_at FROM valuedge_backtest_runs WHERE user_id=${c.get("userId")} ORDER BY created_at DESC LIMIT 20`;return c.json({runs:rows})}
 catch{return c.json({error:"Backtest persistence is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});

app.get("/api/investing/scan/latest",async c=>{
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT id,result,created_at FROM market_scan_runs WHERE user_id=${c.get("userId")} ORDER BY created_at DESC LIMIT 1`;return c.json(rows[0]??{result:null,created_at:null})}
 catch{return c.json({error:"Market scan table is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});


app.post("/api/integrations/apollo/search",async c=>{
 const apiKey=c.env.APOLLO_API_KEY;
 if(!apiKey)return c.json({error:"APOLLO_API_KEY is not configured in Vercel."},503);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON request."},400)}
 const keywords=typeof body.keywords==="string"?body.keywords.trim().slice(0,120):"";
 const titles=Array.isArray(body.titles)?body.titles.filter((v:any)=>typeof v==="string").slice(0,5).map((v:string)=>v.trim().slice(0,80)).filter(Boolean):[];
 const locations=Array.isArray(body.locations)?body.locations.filter((v:any)=>typeof v==="string").slice(0,5).map((v:string)=>v.trim().slice(0,80)).filter(Boolean):[];
 const page=Number.isInteger(body.page)?Math.min(100,Math.max(1,Number(body.page))):1;
 if(!keywords&&!titles.length&&!locations.length)return c.json({error:"Add keywords, job titles or locations to search."},400);
 try{
  const upstream=await fetch("https://api.apollo.io/api/v1/mixed_people/api_search",{method:"POST",headers:{"Content-Type":"application/json","Cache-Control":"no-cache",accept:"application/json","x-api-key":apiKey},body:JSON.stringify({q_keywords:keywords||undefined,person_titles:titles.length?titles:undefined,person_locations:locations.length?locations:undefined,page,per_page:10}),signal:AbortSignal.timeout(12000)});
  if(!upstream.ok){const status=upstream.status===429?429:upstream.status===401||upstream.status===403?503:502;return c.json({error:status===503?"Apollo rejected the configured key or people-search permissions. Check API key scope and plan.":status===429?"Apollo rate limit reached. Try again later.":"Apollo search is temporarily unavailable.",providerStatus:upstream.status},status)}
  const data:any=await upstream.json();
  const people=Array.isArray(data.people)?data.people.slice(0,10).map((person:any)=>({id:typeof person.id==="string"?person.id:"",firstName:typeof person.first_name==="string"?person.first_name:"",lastNameObfuscated:typeof person.last_name_obfuscated==="string"?person.last_name_obfuscated:"",title:typeof person.title==="string"?person.title:"",organization:typeof person.organization?.name==="string"?person.organization.name:"",website:typeof person.organization?.website_url==="string"?person.organization.website_url:"",hasEmail:person.has_email===true,hasCity:person.has_city===true,hasCountry:person.has_country===true})):[];
  return c.json({total:Number(data.total_entries)||people.length,page,people,source:"Apollo People API Search",note:"Search results do not expose email addresses or phone numbers. No contact was saved and no outreach was sent."},{headers:{"Cache-Control":"no-store"}});
 }catch{return c.json({error:"Could not reach Apollo. No contacts were saved and no outreach was sent."},502)}
});

app.get("/api/me",c=>c.json({userId:c.get("userId")}));
app.post("/api/files/:product",async c=>{const product=c.req.param("product");if(!/^[a-z0-9-]{2,40}$/.test(product))return c.json({error:"Invalid product key"},400);const contentType=c.req.header("content-type")??"application/octet-stream";const body=await c.req.arrayBuffer();if(body.byteLength===0||body.byteLength>10*1024*1024)return c.json({error:"File must be between 1 byte and 10 MB"},413);const key=product+"/users/"+c.get("userId")+"/"+crypto.randomUUID();await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});return c.json({key,size:body.byteLength,contentType},201)});
app.get("/api/files/:product/*",async c=>{const key=c.req.param("*");if(!key||key.includes(".."))return c.json({error:"Invalid file key"},400);const object=await c.env.ASSETS.get(c.req.param("product")+"/users/"+c.get("userId")+"/"+key);if(!object)return c.json({error:"Not found"},404);return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"private, no-store"}})});
async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'queued' END,run_at=now()+make_interval(secs=>LEAST(3600,power(2,attempts)::int*30)),locked_at=null,last_error='No handler registered for job type',updated_at=now() WHERE id=${job.id}`}}}
async function runScheduledMarketScan(env:Env){
 try{
  const ownerId=env.SNAPTRADE_ALLOWED_USER_ID||env.SNAPTRADE_OWNER_USER_ID;
  if(!ownerId)return;
  const now=new Date();
  const weekday=now.getUTCDay(),hour=now.getUTCHours();
  // Scan only on weekdays during the broad North American regular-session UTC window.
  if(weekday===0||weekday===6||hour<13||hour>21)return;
  const sql=neon(env.DATABASE_URL);
  const claim=await sql`INSERT INTO market_scan_scheduler_state(user_id,last_attempt_at,last_status,updated_at) VALUES(${ownerId},now(),'running',now()) ON CONFLICT(user_id) DO UPDATE SET last_attempt_at=now(),last_status='running',last_error=null,updated_at=now() WHERE market_scan_scheduler_state.last_attempt_at IS NULL OR market_scan_scheduler_state.last_attempt_at < now()-interval '55 minutes' RETURNING user_id`;
  if(!claim.length)return;
  try{
   const accessToken=await getValuEdgeAccessToken(env,sql,ownerId,"market-data");
   const result=await runValuEdgeMarketScan(env,accessToken);
   await sql`INSERT INTO market_scan_runs(user_id,provider,result) VALUES(${ownerId},'valuedge_mcp',${JSON.stringify(result)}::jsonb)`;
   await sql`UPDATE market_scan_scheduler_state SET last_status='success',last_error=null,updated_at=now() WHERE user_id=${ownerId}`;
  }catch(error){
   const safeMessage=error instanceof Error?error.message.slice(0,180):"Market scan failed";
   await sql`UPDATE market_scan_scheduler_state SET last_status='failed',last_error=${safeMessage},updated_at=now() WHERE user_id=${ownerId}`;
  }
 }catch{
  // Missing migration or transient database errors must not interrupt other scheduled tasks.
 }
}
export { app as backendApp };
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(Promise.all([runDueJobs(env),runPaper(env),runScheduledMarketScan(env)]))}};
