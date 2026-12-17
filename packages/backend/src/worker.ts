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

const storageProductPattern=/^[a-z0-9-]{2,40}$/;
const storageQuotaBytes=5*1024*1024*1024;
app.post("/api/storage/:product/objects",async c=>{
  const product=c.req.param("product");
  if(!storageProductPattern.test(product))return c.json({error:"Invalid product namespace"},400);
  const filename=(c.req.header("x-file-name")??"upload.bin").trim().slice(0,240).replace(/[\\/\\x00-\\x1f]/g,"_");
  const contentType=(c.req.header("content-type")??"application/octet-stream").slice(0,160);
  const folder=(c.req.header("x-folder")??"").trim().slice(0,500);
  const rawTags=c.req.header("x-tags")??"[]";
  let tags:string[]=[];try{const parsed=JSON.parse(rawTags);if(!Array.isArray(parsed)||parsed.length>20||parsed.some(x=>typeof x!=="string"||x.length>40))throw new Error();tags=[...new Set(parsed)];}catch{return c.json({error:"x-tags must be a JSON array of up to 20 short strings"},400)}
  const body=await c.req.arrayBuffer();
  if(body.byteLength===0||body.byteLength>100*1024*1024)return c.json({error:"Files must be between 1 byte and 100 MB"},413);
  const sql=neon(c.env.DATABASE_URL),userId=c.get("userId");
  const used=await sql`SELECT COALESCE(SUM(size_bytes),0)::bigint AS used FROM storage_objects WHERE owner_user_id=${userId} AND deleted_at IS NULL`;
  if(Number(used[0]?.used??0)+body.byteLength>storageQuotaBytes)return c.json({error:"Personal storage quota exceeded (5 GB)."},413);
  const id=crypto.randomUUID(),key=product+"/users/"+userId+"/objects/"+id;
  await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});
  try{
    const rows=await sql`INSERT INTO storage_objects(id,owner_user_id,product_key,object_key,filename,content_type,size_bytes,folder,tags,checksum_sha256) VALUES (${id},${userId},${product},${key},${filename},${contentType},${body.byteLength},${folder},${JSON.stringify(tags)}::jsonb,${null}) RETURNING id,product_key,filename,content_type,size_bytes,folder,tags,created_at`;
    await sql`INSERT INTO storage_events(owner_user_id,object_id,event_type,details) VALUES (${userId},${id},'uploaded',jsonb_build_object('product',${product},'sizeBytes',${body.byteLength}))`;
    return c.json({object:rows[0],quota:{usedBytes:Number(used[0]?.used??0)+body.byteLength,limitBytes:storageQuotaBytes}},201);
  }catch(error){await c.env.ASSETS.delete(key);throw error}
});
app.get("/api/storage/:product/objects",async c=>{
  const product=c.req.param("product");if(!storageProductPattern.test(product))return c.json({error:"Invalid product namespace"},400);
  const q=(c.req.query("q")??"").trim().slice(0,120),folder=(c.req.query("folder")??"").slice(0,500),limit=Math.min(100,Math.max(1,Number(c.req.query("limit")??50)||50));
  const sql=neon(c.env.DATABASE_URL),userId=c.get("userId");
  const rows=await sql`SELECT id,product_key,filename,content_type,size_bytes,folder,tags,created_at,updated_at FROM storage_objects WHERE owner_user_id=${userId} AND product_key=${product} AND deleted_at IS NULL AND (${q}='' OR filename ILIKE ${"%"+q+"%"}) AND (${folder}='' OR folder=${folder}) ORDER BY updated_at DESC LIMIT ${limit}`;
  const totals=await sql`SELECT COALESCE(SUM(size_bytes),0)::bigint AS used_bytes,COUNT(*)::int AS object_count FROM storage_objects WHERE owner_user_id=${userId} AND deleted_at IS NULL`;
  return c.json({objects:rows,totals:totals[0],quotaBytes:storageQuotaBytes});
});
app.get("/api/storage/:product/objects/:id",async c=>{
  const sql=neon(c.env.DATABASE_URL),userId=c.get("userId"),product=c.req.param("product"),id=c.req.param("id");
  const rows=await sql`SELECT object_key,filename,content_type,size_bytes FROM storage_objects WHERE id=${id} AND owner_user_id=${userId} AND product_key=${product} AND deleted_at IS NULL LIMIT 1`;
  if(!rows.length)return c.json({error:"Not found"},404);
  const object=await c.env.ASSETS.get(rows[0].object_key);if(!object)return c.json({error:"Stored object is missing"},404);
  return new Response(object.body,{headers:{"Content-Type":rows[0].content_type,"Content-Length":String(rows[0].size_bytes),"Content-Disposition":'attachment; filename="'+String(rows[0].filename).replace(/["\\r\\n]/g,"_")+'"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
});
app.delete("/api/storage/:product/objects/:id",async c=>{
  const sql=neon(c.env.DATABASE_URL),userId=c.get("userId"),product=c.req.param("product"),id=c.req.param("id");
  const rows=await sql`UPDATE storage_objects SET deleted_at=now(),updated_at=now() WHERE id=${id} AND owner_user_id=${userId} AND product_key=${product} AND deleted_at IS NULL RETURNING object_key`;
  if(!rows.length)return c.json({error:"Not found"},404);
  await c.env.ASSETS.delete(rows[0].object_key);
  await sql`INSERT INTO storage_events(owner_user_id,object_id,event_type,details) VALUES (${userId},${id},'deleted','{}'::jsonb)`;
  return c.json({deleted:true,id});
});

async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'queued' END,run_at=now()+make_interval(secs=>LEAST(3600,power(2,attempts)::int*30)),locked_at=null,last_error='No handler registered for job type',updated_at=now() WHERE id=${job.id}`}}}
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(runDueJobs(env))}};
