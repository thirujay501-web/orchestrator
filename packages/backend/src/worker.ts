import { Hono } from "hono";
import { cors } from "hono/cors";
import { neon } from "@neondatabase/serverless";
import { createAuth } from "./auth";
import type { Env } from "./env";
import { allocateRealizedProfit } from "./wealth/profit-allocation";

type Vars={userId:string};
const app=new Hono<{Bindings:Env;Variables:Vars}>();
app.use("*",async(c,next)=>{const origins=c.env.ALLOWED_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean);return cors({origin:o=>o&&origins.includes(o)?o:"",allowMethods:["GET","POST","PUT","DELETE","OPTIONS"],allowHeaders:["Content-Type","Authorization"],credentials:true})(c,next)});
app.get("/health",async c=>{try{const sql=neon(c.env.DATABASE_URL);await sql`SELECT 1 AS ok`;return c.json({ok:true,service:"orchestrator-backend",database:"connected",environment:c.env.APP_ENV})}catch{return c.json({ok:false,service:"orchestrator-backend",database:"unavailable",environment:c.env.APP_ENV},503)}});
app.on(["GET","POST"],"/api/auth/*",c=>createAuth(c.env).handler(c.req.raw));
app.use("/api/*",async(c,next)=>{if(c.req.path.startsWith("/api/auth/"))return next();const session=await createAuth(c.env).api.getSession({headers:c.req.raw.headers});if(!session?.user?.id)return c.json({error:"Unauthorized"},401);c.set("userId",session.user.id);return next()});
app.get("/api/me",c=>c.json({userId:c.get("userId")}));

const orgIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function requireWealthOwner(sql:ReturnType<typeof neon>,organizationId:string,userId:string){
  const rows=await sql`SELECT role FROM organization_members WHERE organization_id=${organizationId} AND user_id=${userId} LIMIT 1`;
  return rows[0]?.role==="owner"||rows[0]?.role==="admin";
}
app.get("/api/wealth/profit-allocations",async c=>{
  const organizationId=c.req.query("organizationId")??"";
  if(!orgIdPattern.test(organizationId))return c.json({error:"Valid organizationId is required"},400);
  const sql=neon(c.env.DATABASE_URL);
  if(!await requireWealthOwner(sql,organizationId,c.get("userId")))return c.json({error:"Organization owner/admin access required"},403);
  const rows=await sql`SELECT id,broker,external_event_id,currency,realized_net_profit_cents,tax_reserve_cents,reinvest_cents,bmo_pending_cents,status,source,created_at FROM wealth_profit_allocations WHERE organization_id=${organizationId} ORDER BY created_at DESC LIMIT 100`;
  const totals=await sql`SELECT COALESCE(SUM(realized_net_profit_cents),0)::int AS realized_net_profit_cents,COALESCE(SUM(tax_reserve_cents),0)::int AS tax_reserve_cents,COALESCE(SUM(reinvest_cents),0)::int AS reinvest_cents,COALESCE(SUM(bmo_pending_cents),0)::int AS bmo_pending_cents FROM wealth_profit_allocations WHERE organization_id=${organizationId}`;
  return c.json({currency:"CAD",split:{reinvestPercent:50,bmoPercent:50},allocations:rows,totals:totals[0]});
});
app.post("/api/wealth/profit-allocations",async c=>{
  let body:any;try{body=await c.req.json()}catch{return c.json({error:"Invalid JSON body"},400)}
  const organizationId=String(body?.organizationId??"");
  const broker=body?.broker;
  const externalEventId=String(body?.externalEventId??"").trim();
  if(!orgIdPattern.test(organizationId)||!["wealthsimple","moomoo"].includes(broker)||!externalEventId||externalEventId.length>160)return c.json({error:"Valid organizationId, broker and externalEventId are required"},400);
  const sql=neon(c.env.DATABASE_URL);
  if(!await requireWealthOwner(sql,organizationId,c.get("userId")))return c.json({error:"Organization owner/admin access required"},403);
  let allocation;try{allocation=allocateRealizedProfit(body.realizedNetProfitCents,body.taxReserveCents??0)}catch(e){return c.json({error:e instanceof Error?e.message:"Invalid profit values"},400)}
  const inserted=await sql`INSERT INTO wealth_profit_allocations (organization_id,broker,external_event_id,currency,realized_net_profit_cents,tax_reserve_cents,reinvest_cents,bmo_pending_cents,source) VALUES (${organizationId},${broker},${externalEventId},'CAD',${allocation.realizedNetProfitCents},${allocation.taxReserveCents},${allocation.reinvestCents},${allocation.bmoPendingCents},'manual_broker_report') ON CONFLICT (organization_id,broker,external_event_id) DO NOTHING RETURNING id,broker,external_event_id,currency,realized_net_profit_cents,tax_reserve_cents,reinvest_cents,bmo_pending_cents,status,source,created_at`;
  if(inserted.length)return c.json({allocation:inserted[0],message:"Recorded as a manual broker report. Verify against a broker statement before relying on this ledger.",liveTradingEnabled:false,bmoTransferExecuted:false},201);
  const existing=await sql`SELECT id,broker,external_event_id,currency,realized_net_profit_cents,tax_reserve_cents,reinvest_cents,bmo_pending_cents,status,source,created_at FROM wealth_profit_allocations WHERE organization_id=${organizationId} AND broker=${broker} AND external_event_id=${externalEventId} LIMIT 1`;
  return c.json({allocation:existing[0],duplicate:true,liveTradingEnabled:false,bmoTransferExecuted:false});
});

app.post("/api/files/:product",async c=>{const product=c.req.param("product");if(!/^[a-z0-9-]{2,40}$/.test(product))return c.json({error:"Invalid product key"},400);const contentType=c.req.header("content-type")??"application/octet-stream";const body=await c.req.arrayBuffer();if(body.byteLength===0||body.byteLength>10*1024*1024)return c.json({error:"File must be between 1 byte and 10 MB"},413);const key=product+"/users/"+c.get("userId")+"/"+crypto.randomUUID();await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});return c.json({key,size:body.byteLength,contentType},201)});
app.get("/api/files/:product/*",async c=>{const key=c.req.param("*");if(!key||key.includes(".."))return c.json({error:"Invalid file key"},400);const object=await c.env.ASSETS.get(c.req.param("product")+"/users/"+c.get("userId")+"/"+key);if(!object)return c.json({error:"Not found"},404);return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"private, no-store"}})});
async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'queued' END,run_at=now()+make_interval(secs=>LEAST(3600,power(2,attempts)::int*30)),locked_at=null,last_error='No handler registered for job type',updated_at=now() WHERE id=${job.id}`}}}
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(runDueJobs(env))}};
