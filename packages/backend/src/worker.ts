import { Hono } from "hono";
import { cors } from "hono/cors";
import { neon } from "@neondatabase/serverless";
import { createAuth } from "./auth";
import type { Env } from "./env";
type Vars={userId:string};
const app=new Hono<{Bindings:Env;Variables:Vars}>();
app.use("*",async(c,next)=>{const origins=c.env.ALLOWED_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean);return cors({origin:o=>o&&(origins.includes(o)||(o.endsWith(".vercel.app")&&/^https:\/\/orchestrator2(?:-|\.|$)/.test(o)))?o:"",allowMethods:["GET","POST","PUT","DELETE","OPTIONS"],allowHeaders:["Content-Type","Authorization"],credentials:true})(c,next)});
app.get("/health",c=>c.json({ok:true,service:"orchestrator-backend",environment:c.env.APP_ENV,ai:"cloudflare-workers-ai"}));
app.on(["GET","POST"],"/api/auth/*",c=>createAuth(c.env).handler(c.req.raw));

// AI requests use the app's Supabase session, verified directly with Supabase.
// Workers AI runs on the Cloudflare Free allocation; requests fail closed when
// the account/model allowance is exhausted rather than switching to paid APIs.
app.post("/api/ai",async c=>{
  const token=c.req.header("authorization")?.replace(/^Bearer\s+/i,"");
  if(!token)return c.json({error:"Sign in to use the assistant."},401);
  if(!c.env.SUPABASE_URL||!c.env.SUPABASE_PUBLISHABLE_KEY)return c.json({error:"AI authentication is not configured on the backend."},503);
  const auth=await fetch(c.env.SUPABASE_URL.replace(/\/$/,"")+"/auth/v1/user",{headers:{apikey:c.env.SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+token}});
  if(!auth.ok)return c.json({error:"Your session is invalid or expired."},401);
  const user=await auth.json() as {id?:string};
  if(!user.id)return c.json({error:"Your session is invalid or expired."},401);
  let body:{messages?:Array<{role?:string;content?:string}>};
  try{body=await c.req.json()}catch{return c.json({error:"Invalid request body."},400)}
  const messages=(Array.isArray(body.messages)?body.messages.slice(-10):[])
    .filter((m)=> (m.role==="user"||m.role==="assistant")&&typeof m.content==="string"&&m.content.trim().length>0)
    .map(m=>({role:m.role as "user"|"assistant",content:m.content!.trim().slice(0,3000)}));
  const total=messages.reduce((n,m)=>n+m.content.length,0);
  if(!messages.length||messages[messages.length-1].role!=="user")return c.json({error:"Send a user message to continue."},400);
  if(total>6000)return c.json({error:"This conversation is too long. Start a new chat or shorten the messages."},413);
  try{
    const sql=neon(c.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS ai_usage_daily (usage_date date PRIMARY KEY, requests integer NOT NULL DEFAULT 0)`;
    const usage=await sql`INSERT INTO ai_usage_daily (usage_date,requests) VALUES (timezone('UTC',now())::date,1) ON CONFLICT (usage_date) DO UPDATE SET requests=ai_usage_daily.requests+1 WHERE ai_usage_daily.requests<5 RETURNING requests`;
    if(!usage.length)return c.json({error:"The shared free AI daily request limit has been reached. It resets at 00:00 UTC; no paid fallback is enabled."},429);
    const result=await c.env.AI.run("@cf/zai-org/glm-4.7-flash",{
      messages:[
        {role:"system",content:"You are Orchestrator AI, an operations and product-building copilot. Give practical, concise advice. Do not claim external actions or integrations succeeded unless verified. Require explicit approval for consequential external actions. Never ask for passwords, API keys or banking credentials. For software improvements prioritize security, reliability, user value and low operating cost."},
        ...messages
      ],
      max_tokens:300
    }) as {response?:string};
    return c.json({message:result.response||"I couldn't generate a response. Please try again."},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    const message=error instanceof Error?error.message:"";
    if(/quota|limit|neuron|capacity|429/i.test(message))return c.json({error:"The free daily AI allowance is currently exhausted. It resets at 00:00 UTC; no paid fallback is enabled."},429);
    return c.json({error:"Cloudflare Workers AI is temporarily unavailable. No paid provider fallback is enabled."},503);
  }
});

app.use("/api/*",async(c,next)=>{if(c.req.path.startsWith("/api/auth/")||c.req.path==="/api/ai")return next();const session=await createAuth(c.env).api.getSession({headers:c.req.raw.headers});if(!session?.user?.id)return c.json({error:"Unauthorized"},401);c.set("userId",session.user.id);return next()});
app.get("/api/me",c=>c.json({userId:c.get("userId")}));
app.post("/api/files/:product",async c=>{const product=c.req.param("product");if(!/^[a-z0-9-]{2,40}$/.test(product))return c.json({error:"Invalid product key"},400);const contentType=c.req.header("content-type")??"application/octet-stream";const body=await c.req.arrayBuffer();if(body.byteLength===0||body.byteLength>10*1024*1024)return c.json({error:"File must be between 1 byte and 10 MB"},413);const key=product+"/users/"+c.get("userId")+"/"+crypto.randomUUID();await c.env.ASSETS.put(key,body,{httpMetadata:{contentType}});return c.json({key,size:body.byteLength,contentType},201)});
app.get("/api/files/:product/*",async c=>{const key=c.req.param("*");if(!key||key.includes(".."))return c.json({error:"Invalid file key"},400);const object=await c.env.ASSETS.get(c.req.param("product")+"/users/"+c.get("userId")+"/"+key);if(!object)return c.json({error:"Not found"},404);return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType??"application/octet-stream","Cache-Control":"private, no-store"}})});
async function runDueJobs(env:Env){const sql=neon(env.DATABASE_URL);const due=await sql`UPDATE automation_jobs SET status='processing',locked_at=now(),attempts=attempts+1,updated_at=now() WHERE id IN (SELECT id FROM automation_jobs WHERE status='queued' AND run_at<=now() AND attempts<max_attempts ORDER BY run_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id,job_type,attempts,max_attempts`;for(const job of due){if(job.job_type==="noop"){await sql`UPDATE automation_jobs SET status='completed',locked_at=null,updated_at=now() WHERE id=${job.id}`}else{await sql`UPDATE automation_jobs SET status='failed',locked_at=null,last_error='No handler registered for job type. Configure and test a handler before enqueueing this job.',updated_at=now() WHERE id=${job.id}`}}}
export default {fetch:app.fetch,async scheduled(_event:ScheduledEvent,env:Env,ctx:ExecutionContext){ctx.waitUntil(runDueJobs(env))}};
