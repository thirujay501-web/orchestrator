import { Hono } from "hono";
import { cors } from "hono/cors";
import { neon } from "@neondatabase/serverless";
import { createAuth } from "./auth";
import type { Env } from "./env";
import { savePaperSettings, readPaper, runPaper } from "./paper-bot";
import { runHistoricalBacktest } from "./paper-backtest.js";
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
app.get("/api/me",c=>c.json({userId:c.get("userId")}));
app.post("/api/files/:product",async c=>{const product=c.req.param("product");if(!/^[a-z0-9-]{2,40}$/.test(product))return c.json({error:"Invalid product key"},400);const contentType=c.req.header("content-type")??"application/octet-stream";const body=await c.req.arrayBuffer();if(body.byteLength===0||body.byteLength>10*1024*1024)return c.json({error:"File must be between 1 byte and 10 MB"},413);const key=product+"/users/"+c.get("userId")+"/"+crypto.randomUUID();await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});return c.json({key,size:body.byteLength,contentType},201)});
app.get("/api/files/:product/*",async c=>{const key=c.req.param("*");if(!key||key.includes(".."))return c.json({error:"Invalid file key"},400);const object=await c.env.ASSETS.get(c.req.param("product")+"/users/"+c.get("userId")+"/"+key);if(!object)return c.json({error:"Not found"},404);return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"private, no-store"}})});
async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status=CASE WHEN attempts>=max_attempts THEN 'failed' ELSE 'queued' END,run_at=now()+make_interval(secs=>LEAST(3600,power(2,attempts)::int*30)),locked_at=null,last_error='No handler registered for job type',updated_at=now() WHERE id=${job.id}`}}}
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(Promise.all([runDueJobs(env),runPaper(env)]))}};
