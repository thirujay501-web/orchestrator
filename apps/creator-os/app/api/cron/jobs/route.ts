import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
export const runtime = "nodejs";
export const maxDuration = 60;
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
function authorized(request: NextRequest) {
  const expected = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || request.headers.get("x-cron-secret") || "";
  if (!expected || !provided) return false;
  const a = Buffer.from(expected), b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function GET(request: NextRequest) { return POST(request); }
export async function POST(request: NextRequest) {
  if (!authorized(request)) return fail("Unauthorized.", 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY, openaiKey = process.env.OPENAI_API_KEY;
  if (!url || !serviceKey) return fail("Server database credentials are not configured.", 503);
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: jobs, error } = await supabase.from("automation_jobs").select("id,app_key,job_type,payload,attempts,max_attempts").eq("status", "queued").lte("run_at", new Date().toISOString()).order("run_at").limit(5);
  if (error) return fail(error.message, 500);
  const results: Array<{id:string;status:string;error?:string}> = [];
  for (const job of jobs || []) {
    const claim = await supabase.from("automation_jobs").update({ status: "processing", attempts: job.attempts + 1, last_error: null }).eq("id", job.id).eq("status", "queued").select("id").maybeSingle();
    if (claim.error || !claim.data) continue;
    try {
      if (job.job_type !== "ai_task") throw new Error("Unsupported job type.");
      if (!openaiKey) throw new Error("OPENAI_API_KEY is not configured.");
      const prompt = typeof job.payload?.prompt === "string" ? job.payload.prompt : "";
      if (!prompt) throw new Error("Job payload is missing its prompt.");
      const ai = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4.1-mini", input: prompt, max_output_tokens: 1000 }) });
      const body = await ai.json().catch(() => ({}));
      if (!ai.ok) throw new Error(body?.error?.message || "AI provider failed.");
      const output = (body.output || []).flatMap((item: {content?:Array<{type?:string;text?:string}>}) => item.content || []).filter((part: {type?:string}) => part.type === "output_text").map((part: {text?:string}) => part.text || "").join("\n");
      const done = await supabase.from("automation_jobs").update({ status: "completed", payload: { ...job.payload, result: output, completedAt: new Date().toISOString() } }).eq("id", job.id);
      if (done.error) throw done.error;
      results.push({ id: job.id, status: "completed" });
    } catch (e) {
      const message = e instanceof Error ? e.message.slice(0,1000) : "Job failed.";
      const retry = job.attempts + 1 < job.max_attempts;
      await supabase.from("automation_jobs").update({ status: retry ? "queued" : "failed", ...(retry ? {run_at:new Date(Date.now()+Math.min(60,2**(job.attempts+1))*60000).toISOString()} : {}), last_error: message }).eq("id", job.id);
      results.push({ id: job.id, status: retry ? "retrying" : "failed", error: message });
    }
  }
  return NextResponse.json({ processed: results.length, results });
}
