import { Hono } from "hono";
import { cors } from "hono/cors";
import { neon } from "@neondatabase/serverless";
import { createAuth } from "./auth";
import type { Env } from "./env";
import { savePaperSettings, readPaper, runPaper } from "./paper-bot";
import { runHistoricalBacktest } from "./paper-backtest.js";
import { createSnapTradePortal, fetchSnapTradeSnapshot, snapTradeConfigured } from "./snaptrade";
import { runValuEdgeMarketScan } from "./valuedge";
type Vars={userId:string};
const app=new Hono<{Bindings:Env;Variables:Vars}>();
app.use("*",async(c,next)=>{const origins=c.env.ALLOWED_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean);return cors({origin:o=>o&&origins.includes(o)?o:"",allowMethods:["GET","POST","PUT","DELETE","OPTIONS"],allowHeaders:["Content-Type","Authorization"],credentials:true})(c,next)});
app.get("/health",async c=>{try{const sql=neon(c.env.DATABASE_URL);await sql`SELECT 1 AS ok`;return c.json({ok:true,service:"orchestrator-backend",database:"connected",environment:c.env.APP_ENV})}catch{return c.json({ok:false,service:"orchestrator-backend",database:"unavailable",environment:c.env.APP_ENV},503)}});
app.on(["GET","POST"],"/api/auth/*",c=>createAuth(c.env).handler(c.req.raw));
app.use("/api/*",async(c,next)=>{if(c.req.path.startsWith("/api/auth/"))return next();const session=await createAuth(c.env).api.getSession({headers:c.req.raw.headers});if(!session?.user?.id)return c.json({error:"Unauthorized"},401);c.set("userId",session.user.id);return next()});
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

function isSnapTradeOwner(env:Env,userId:string){return Boolean(env.SNAPTRADE_ALLOWED_USER_ID && env.SNAPTRADE_ALLOWED_USER_ID===userId)}
app.get("/api/integrations/status",async c=>{
 const userId=c.get("userId");
 const sql=neon(c.env.DATABASE_URL);
 let saved:any=null,scanState:any=null;
 try{const rows=await sql`SELECT synced_at,snapshot FROM brokerage_sync_snapshots WHERE user_id=${userId} AND provider='snaptrade' LIMIT 1`;saved=rows[0]??null}catch{}
 try{const rows=await sql`SELECT last_attempt_at,last_status,last_error FROM market_scan_scheduler_state WHERE user_id=${userId} LIMIT 1`;scanState=rows[0]??null}catch{}
 return c.json({
  snaptrade:{configured:snapTradeConfigured(c.env),ownerAuthorized:isSnapTradeOwner(c.env,userId),lastSyncedAt:saved?.synced_at??null,connectionCount:saved?.snapshot?.connectionCount??0,accountCount:saved?.snapshot?.accountCount??0},
  valuedge:{server:"https://valuedge.app/mcp/market-data",oauthTokenConfigured:Boolean(c.env.VALUEDGE_MCP_ACCESS_TOKEN),lastScanAttemptAt:scanState?.last_attempt_at??null,scheduledScanStatus:scanState?.last_status??"not scheduled",scheduledScanError:scanState?.last_error??null,note:"ChatGPT's ValuEdge authorization is separate from Orchestrator's app authorization."}
 });
});
app.post("/api/integrations/snaptrade/portal",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials must be configured as Cloudflare Worker secrets."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured for this Orchestrator user."},403);
 let body:any={};try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON"},400)}
 const broker=body?.broker;
 if(broker!=="WEALTHSIMPLE"&&broker!=="MOOMOO")return c.json({error:"Choose WEALTHSIMPLE or MOOMOO."},400);
 try{return c.json(await createSnapTradePortal(c.env,broker))}catch{return c.json({error:"Could not create a SnapTrade connection portal. Verify the Personal API key and broker access."},502)}
});
app.post("/api/integrations/snaptrade/sync",async c=>{
 const userId=c.get("userId");
 if(!snapTradeConfigured(c.env))return c.json({error:"SnapTrade API credentials must be configured as Cloudflare Worker secrets."},503);
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured for this Orchestrator user."},403);
 try{
  const snapshot=await fetchSnapTradeSnapshot(c.env);
  const sql=neon(c.env.DATABASE_URL);
  await sql`INSERT INTO brokerage_sync_snapshots(user_id,provider,snapshot,synced_at) VALUES(${userId},'snaptrade',${JSON.stringify(snapshot)}::jsonb,now()) ON CONFLICT(user_id,provider) DO UPDATE SET snapshot=EXCLUDED.snapshot,synced_at=now()`;
  return c.json({ok:true,syncedAt:snapshot.fetchedAt,connectionCount:snapshot.connectionCount,accountCount:snapshot.accountCount,snapshot});
 }catch(error){return c.json({error:error instanceof Error?error.message:"SnapTrade sync failed"},502)}
});
app.get("/api/integrations/snaptrade/snapshot",async c=>{
 const userId=c.get("userId");
 if(!isSnapTradeOwner(c.env,userId))return c.json({error:"SnapTrade owner allowlist is not configured for this Orchestrator user."},403);
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT snapshot,synced_at FROM brokerage_sync_snapshots WHERE user_id=${userId} AND provider='snaptrade' LIMIT 1`;return c.json(rows[0]??{snapshot:null,synced_at:null})}
 catch{return c.json({error:"Brokerage snapshot table is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});
app.post("/api/investing/scan",async c=>{
 const userId=c.get("userId");
 try{
  const result=await runValuEdgeMarketScan(c.env);
  const sql=neon(c.env.DATABASE_URL);
  await sql`INSERT INTO market_scan_runs(user_id,provider,result) VALUES(${userId},'valuedge_mcp',${JSON.stringify(result)}::jsonb)`;
  return c.json({ok:true,result});
 }catch(error){return c.json({error:error instanceof Error?error.message:"ValuEdge market scan failed"},502)}
});
app.get("/api/investing/scan/latest",async c=>{
 const sql=neon(c.env.DATABASE_URL);
 try{const rows=await sql`SELECT id,result,created_at FROM market_scan_runs WHERE user_id=${c.get("userId")} ORDER BY created_at DESC LIMIT 1`;return c.json(rows[0]??{result:null,created_at:null})}
 catch{return c.json({error:"Market scan table is not ready. Apply migration 0002_investing_integrations.sql."},503)}
});

app.get("/api/me",c=>c.json({userId:c.get("userId")}));
app.post("/api/files/:product",async c=>{const product=c.req.param("product");if(!/^[a-z0-9-]{2,40}$/.test(product))return c.json({error:"Invalid product key"},400);const contentType=c.req.header("content-type")??"application/octet-stream";const body=await c.req.arrayBuffer();if(body.byteLength===0||body.byteLength>10*1024*1024)return c.json({error:"File must be between 1 byte and 10 MB"},413);const key=product+"/users/"+c.get("userId")+"/"+crypto.randomUUID();await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});return c.json({key,size:body.byteLength,contentType},201)});
app.get("/api/files/:product/*",async c=>{const key=c.req.param("*");if(!key||key.includes(".."))return c.json({error:"Invalid file key"},400);const object=await c.env.ASSETS.get(c.req.param("product")+"/users/"+c.get("userId")+"/"+key);if(!object)return c.json({error:"Not found"},404);return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"private, no-store"}})});
async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'queued' END,run_at=now()+make_interval(secs=>LEAST(3600,power(2,attempts)::int*30)),locked_at=null,last_error='No handler registered for job type',updated_at=now() WHERE id=${job.id}`}}}
async function runScheduledMarketScan(env:Env){
 const ownerId=env.SNAPTRADE_ALLOWED_USER_ID;
 if(!ownerId)return;
 const now=new Date();
 const weekday=now.getUTCDay(),hour=now.getUTCHours();
 // Scan only on weekdays during the broad North American regular-session UTC window.
 if(weekday===0||weekday===6||hour<13||hour>21)return;
 const sql=neon(env.DATABASE_URL);
 const claim=await sql`INSERT INTO market_scan_scheduler_state(user_id,last_attempt_at,last_status,updated_at) VALUES(${ownerId},now(),'running',now()) ON CONFLICT(user_id) DO UPDATE SET last_attempt_at=now(),last_status='running',last_error=null,updated_at=now() WHERE market_scan_scheduler_state.last_attempt_at IS NULL OR market_scan_scheduler_state.last_attempt_at < now()-interval '55 minutes' RETURNING user_id`;
 if(!claim.length)return;
 try{
  const result=await runValuEdgeMarketScan(env);
  await sql`INSERT INTO market_scan_runs(user_id,provider,result) VALUES(${ownerId},'valuedge_mcp',${JSON.stringify(result)}::jsonb)`;
  await sql`UPDATE market_scan_scheduler_state SET last_status='success',last_error=null,updated_at=now() WHERE user_id=${ownerId}`;
 }catch(error){
  const safeMessage=error instanceof Error?error.message.slice(0,180):"Market scan failed";
  await sql`UPDATE market_scan_scheduler_state SET last_status='failed',last_error=${safeMessage},updated_at=now() WHERE user_id=${ownerId}`;
 }
}
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(Promise.all([runDueJobs(env),runPaper(env),runScheduledMarketScan(env)]))}};
